//! Antialiased strokes and dots, each pixel keeping the brightest of what covers it.

use crate::{math::coverage, plane::Plane};

#[inline]
fn keep_brighter(canvas: &mut Plane, x: usize, y: usize, value: f32) {
    let cell = &mut canvas.data[y * canvas.width + x];
    if value > *cell {
        *cell = value;
    }
}

/// A stroke from `a` to `b` with round caps, `half` wide to either side.
pub fn segment(canvas: &mut Plane, (ax, ay): (f32, f32), (bx, by): (f32, f32), half: f32, value: f32) {
    if !(value > 0.0 && half > 0.0) || ![ax, ay, bx, by].iter().all(|coordinate| coordinate.is_finite()) {
        return;
    }
    let reach = half + 1.0;
    let last_x = canvas.width as f32 - 1.0;
    let last_y = canvas.height as f32 - 1.0;
    let x_min = (ax.min(bx) - reach).floor().max(0.0);
    let x_max = (ax.max(bx) + reach).ceil().min(last_x);
    let y_min = (ay.min(by) - reach).floor().max(0.0);
    let y_max = (ay.max(by) + reach).ceil().min(last_y);
    if x_min > x_max || y_min > y_max {
        return;
    }
    let (dx, dy) = (bx - ax, by - ay);
    let length_squared = dx * dx + dy * dy;
    let length = length_squared.sqrt();
    for y in (y_min as usize)..=(y_max as usize) {
        let py = y as f32;
        let (mut from, mut to) = (x_min, x_max);
        // Whatever lies within reach of the segment lies within reach of its line, which crosses this row here.
        if dy.abs() > 1e-3 {
            let crossing = ax + (py - ay) * dx / dy;
            let spread = reach * length / dy.abs();
            from = from.max((crossing - spread).floor());
            to = to.min((crossing + spread).ceil());
        }
        if from > to {
            continue;
        }
        for x in (from as usize)..=(to as usize) {
            let px = x as f32;
            let t = if length_squared > 0.0 { (((px - ax) * dx + (py - ay) * dy) / length_squared).clamp(0.0, 1.0) } else { 0.0 };
            let (qx, qy) = (ax + t * dx - px, ay + t * dy - py);
            let share = coverage((qx * qx + qy * qy).sqrt(), half);
            if share > 0.0 {
                keep_brighter(canvas, x, y, share * value);
            }
        }
    }
}

pub fn disc(canvas: &mut Plane, (cx, cy): (f32, f32), radius: f32, value: f32) {
    if !(value > 0.0 && radius > 0.0) || !cx.is_finite() || !cy.is_finite() {
        return;
    }
    let reach = radius + 1.0;
    let x_min = (cx - reach).floor().max(0.0) as isize;
    let x_max = (cx + reach).ceil().min(canvas.width as f32 - 1.0) as isize;
    let y_min = (cy - reach).floor().max(0.0) as isize;
    let y_max = (cy + reach).ceil().min(canvas.height as f32 - 1.0) as isize;
    for y in y_min..=y_max {
        for x in x_min..=x_max {
            let (qx, qy) = (x as f32 - cx, y as f32 - cy);
            let share = coverage((qx * qx + qy * qy).sqrt(), radius);
            if share > 0.0 {
                keep_brighter(canvas, x as usize, y as usize, share * value);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strokes_cover_their_width() {
        let mut canvas = Plane::new(20, 20);
        segment(&mut canvas, (2.0, 10.0), (17.0, 10.0), 1.0, 0.5);
        assert_eq!(canvas.at(10, 10), 0.5);
        assert_eq!(canvas.at(10, 12), 0.0);
        disc(&mut canvas, (10.0, 10.0), 2.0, 1.0);
        assert_eq!(canvas.at(10, 10), 1.0);
        assert_eq!(canvas.at(2, 2), 0.0);
    }
}
