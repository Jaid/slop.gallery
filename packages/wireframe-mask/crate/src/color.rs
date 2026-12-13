//! What the mask is drawn from: the picture’s lightness and how opaque it is.

use crate::{math::cube_root, plane::Plane};

fn linear_table() -> [f32; 256] {
    let mut table = [0.0; 256];
    for (index, entry) in table.iter_mut().enumerate() {
        let encoded = index as f32 / 255.0;
        *entry = if encoded <= 0.04045 { encoded / 12.92 } else { ((encoded + 0.055) / 1.055).powf(2.4) };
    }
    table
}

/// The linear RGB of every pixel, composited over white by its alpha.
fn linear_pixels(rgba: &[u8]) -> impl Iterator<Item = [f32; 3]> + '_ {
    let table = linear_table();
    rgba.chunks_exact(4).map(move |pixel| {
        let alpha = pixel[3] as f32 / 255.0;
        let over = 1.0 - alpha;
        [table[pixel[0] as usize] * alpha + over, table[pixel[1] as usize] * alpha + over, table[pixel[2] as usize] * alpha + over]
    })
}

/// OkLab’s perceptual lightness of every pixel, 0 for black and 1 for white.
pub fn lightness(rgba: &[u8], width: usize, height: usize) -> Plane {
    let data = linear_pixels(rgba)
        .map(|[r, g, b]| {
            let l = cube_root(0.412_221_47 * r + 0.536_332_55 * g + 0.051_445_995 * b);
            let m = cube_root(0.211_903_5 * r + 0.680_699_5 * g + 0.107_396_96 * b);
            let s = cube_root(0.088_302_46 * r + 0.281_718_85 * g + 0.629_978_7 * b);
            (0.210_454_26 * l + 0.793_617_8 * m - 0.004_072_047 * s).clamp(0.0, 1.0)
        })
        .collect();
    Plane { width, height, data }
}

/// How opaque every pixel is, or nothing when all of them are.
pub fn coverage(rgba: &[u8], width: usize, height: usize) -> Option<Plane> {
    if rgba.chunks_exact(4).all(|pixel| pixel[3] == 255) {
        return None;
    }
    let data = rgba.chunks_exact(4).map(|pixel| pixel[3] as f32 / 255.0).collect();
    Some(Plane { width, height, data })
}
