//! How steeply the picture’s lightness changes, and which way.

use crate::plane::Plane;

/// Scharr’s derivatives along x and y, as change per pixel.
pub fn scharr(plane: &Plane) -> (Plane, Plane) {
    let (width, height) = (plane.width, plane.height);
    let mut gx = Plane::new(width, height);
    let mut gy = Plane::new(width, height);
    for y in 0..height {
        let above = y.saturating_sub(1);
        let below = (y + 1).min(height - 1);
        for x in 0..width {
            let left = x.saturating_sub(1);
            let right = (x + 1).min(width - 1);
            let a = plane.at(left, above);
            let b = plane.at(x, above);
            let c = plane.at(right, above);
            let d = plane.at(left, y);
            let f = plane.at(right, y);
            let g = plane.at(left, below);
            let h = plane.at(x, below);
            let i = plane.at(right, below);
            gx.data[y * width + x] = (3.0 * (c - a) + 10.0 * (f - d) + 3.0 * (i - g)) / 32.0;
            gy.data[y * width + x] = (3.0 * (g - a) + 10.0 * (h - b) + 3.0 * (i - c)) / 32.0;
        }
    }
    (gx, gy)
}

pub fn magnitude(gx: &Plane, gy: &Plane) -> Plane {
    gx.zip(gy, |x, y| (x * x + y * y).sqrt())
}
