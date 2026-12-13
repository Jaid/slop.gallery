//! Small numeric helpers. WebAssembly has no instructions for `cbrt` or `powf`, so the standard library calls software implementations, which cost tens of nanoseconds each: per-pixel paths use the cheaper forms here instead.

#[inline]
pub fn smoothstep(edge0: f32, edge1: f32, value: f32) -> f32 {
    let t = ((value - edge0) / (edge1 - edge0)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

/// The cube root of a value that isn’t negative, to about 1e-6 relative: a guess from the float’s bits within 3.2%, refined by two Newton steps.
#[inline]
pub fn cube_root(value: f32) -> f32 {
    if value <= 0.0 {
        return 0.0;
    }
    let mut root = f32::from_bits(value.to_bits() / 3 + 709_958_130);
    root = (2.0 * root + value / (root * root)) / 3.0;
    (2.0 * root + value / (root * root)) / 3.0
}

/// How much of a pixel a band `half` wide to either side of a line covers when the pixel’s center lies `distance` from that line, as a pixel-wide box sees it.
#[inline]
pub fn coverage(distance: f32, half: f32) -> f32 {
    ((distance + 0.5).min(half) - (distance - 0.5).max(-half)).clamp(0.0, 1.0)
}

/// How many pixels a length given for an image 1024 pixels along its longer side spans in one `width` × `height`.
#[inline]
pub fn scale(width: usize, height: usize) -> f32 {
    width.max(height) as f32 / 1024.0
}

/// A function tabulated over `from..to` and interpolated linearly, clamped outside, for curves applied to every pixel.
pub struct Table {
    from: f32,
    step: f32,
    values: Vec<f32>,
}

impl Table {
    pub fn new(from: f32, to: f32, function: impl Fn(f32) -> f32) -> Self {
        const SIZE: usize = 4096;
        let step = (to - from) / (SIZE - 1) as f32;
        Self {
            from,
            step,
            values: (0..SIZE).map(|index| function(from + step * index as f32)).collect(),
        }
    }

    #[inline]
    pub fn get(&self, value: f32) -> f32 {
        let position = ((value - self.from) / self.step).max(0.0).min((self.values.len() - 1) as f32);
        let index = (position as usize).min(self.values.len() - 2);
        let within = position - index as f32;
        // SAFETY: index + 1 < len by the min above, and the table holds at least two values.
        let (a, b) = unsafe { (*self.values.get_unchecked(index), *self.values.get_unchecked(index + 1)) };
        a + (b - a) * within
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cube_root_is_close() {
        for value in [1e-6f32, 0.001, 0.0123, 0.2, 0.5, 0.999, 1.0, 1.7] {
            assert!((cube_root(value) - value.cbrt()).abs() < 1e-5 * value.cbrt(), "{value}: {} vs {}", cube_root(value), value.cbrt());
        }
        assert_eq!(cube_root(0.0), 0.0);
    }

    #[test]
    fn tables_interpolate() {
        let table = Table::new(0.0, 1.0, |value| value.powf(2.2));
        for value in [0.0f32, 0.1, 0.37, 0.8, 1.0] {
            assert!((table.get(value) - value.powf(2.2)).abs() < 1e-4, "{value}");
        }
        assert_eq!(table.get(-1.0), 0.0);
        assert!((table.get(2.0) - 1.0).abs() < 1e-6);
    }

    #[test]
    fn coverage_of_a_band() {
        assert_eq!(coverage(0.0, 1.0), 1.0);
        assert!((coverage(0.0, 0.25) - 0.5).abs() < 1e-6);
        assert_eq!(coverage(3.0, 1.0), 0.0);
    }
}
