//! Times the wireframe’s stages natively on a test card 1024 pixels square: cargo test --release --test profile -- --ignored --nocapture

use std::time::Instant;

use wireframe_mask::{Options, blur, color, edges, gradient, plane::Plane, wireframe};

const SIDE: usize = 1024;

/// rings of light and dark round two centers, edges in every direction and at every scale
fn card() -> Vec<u8> {
    let mut rgba = Vec::with_capacity(SIDE * SIDE * 4);
    for y in 0..SIDE {
        for x in 0..SIDE {
            let (u, v) = (x as f32 / SIDE as f32, y as f32 / SIDE as f32);
            let near = ((u - 0.3).powi(2) + (v - 0.4).powi(2)).sqrt();
            let far = ((u - 0.7).powi(2) + (v - 0.7).powi(2)).sqrt();
            let value = 128.0 + 60.0 * (near * 40.0).sin() * (-near * 4.0).exp() + 60.0 * (far * 90.0).sin().signum() * (-far * 6.0).exp();
            rgba.extend([value as u8, (value * 0.9) as u8, (255.0 - value) as u8, 255]);
        }
    }
    rgba
}

fn time<T>(label: &str, run: impl FnOnce() -> T) -> T {
    let started = Instant::now();
    let result = run();
    println!("{label:>16} {:>7.1} ms", started.elapsed().as_secs_f64() * 1000.0);
    result
}

#[test]
#[ignore]
fn stages() {
    let rgba = card();
    let light = time("lightness", || color::lightness(&rgba, SIDE, SIDE));
    let (gx, gy) = time("gradient", || gradient::scharr(&blur::gaussian(&light, 1.2)));
    let strength: Plane = gradient::magnitude(&gx, &gy).normalized(0.98);
    time("blur σ 3", || blur::gaussian(&strength, 3.0));
    let ridges = time("ridges", || edges::ridges(&gx, &gy, &strength, 0.14, 0.32));
    let traced = time("trace", || edges::spread(&ridges, 9.0));
    println!("{:>16} {}", "traced", traced.len());
    time("mask", || wireframe::mask(&rgba, SIDE, SIDE, &Options::default()));
    time("mask, no relax", || wireframe::mask(&rgba, SIDE, SIDE, &Options { relax: 0.0, ..Options::default() }));
}
