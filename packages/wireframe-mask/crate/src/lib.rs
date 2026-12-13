//! Draws a picture as the triangle mesh a modeler would build of it, see [`wireframe`], as a mask of one byte per pixel, 0 for nothing and 255 for full light.
//!
//! The WebAssembly build exports plain functions, no bindings: the caller reserves the picture, the options and the mask in this module’s memory with `alloc`, calls `run` and frees them with `release`.

pub mod blur;
pub mod color;
pub mod draw;
pub mod edges;
pub mod gradient;
pub mod math;
pub mod plane;
pub mod random;
pub mod voronoi;
pub mod wireframe;

use std::alloc::{Layout, alloc as allocate, dealloc};

pub use wireframe::Options;

const ALIGNMENT: usize = 16;

/// Reserves `size` bytes, or returns null for none.
#[unsafe(no_mangle)]
pub extern "C" fn alloc(size: usize) -> *mut u8 {
    match Layout::from_size_align(size, ALIGNMENT) {
        Ok(layout) if size > 0 => unsafe { allocate(layout) },
        _ => std::ptr::null_mut(),
    }
}

/// Frees what `alloc` reserved.
///
/// # Safety
/// `pointer` has to come from `alloc` with the same `size`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn release(pointer: *mut u8, size: usize) {
    if !pointer.is_null() && size > 0 {
        unsafe { dealloc(pointer, Layout::from_size_align_unchecked(size, ALIGNMENT)) }
    }
}

/// How many options `run` reads, in the order of [`Options`]’ fields.
#[unsafe(no_mangle)]
pub extern "C" fn option_count() -> u32 {
    Options::COUNT as u32
}

/// Draws the mask of the `width` × `height` RGBA picture into `out`, one byte per pixel, with the `count` options. Returns 0, or −1 for no picture.
///
/// # Safety
/// `rgba` has to hold `width × height × 4` bytes, `options` `count` floats and `out` `width × height` bytes.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn run(rgba: *const u8, width: u32, height: u32, options: *const f32, count: u32, out: *mut u8) -> i32 {
    let (width, height) = (width as usize, height as usize);
    let pixels = width * height;
    if rgba.is_null() || out.is_null() || pixels == 0 {
        return -1;
    }
    let rgba = unsafe { std::slice::from_raw_parts(rgba, pixels * 4) };
    let options = if options.is_null() || count == 0 { &[][..] } else { unsafe { std::slice::from_raw_parts(options, count as usize) } };
    let Some(mask) = wireframe::mask(rgba, width, height, &Options::from_slice(options)) else {
        return -1;
    };
    mask.write_bytes(unsafe { std::slice::from_raw_parts_mut(out, pixels) });
    0
}
