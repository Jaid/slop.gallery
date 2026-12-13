//! Single-channel float images. Continuous coordinates put the center of pixel `(x, y)` at `(x, y)`, so an image spans `-0.5..width - 0.5`.

#[derive(Clone, Debug, PartialEq)]
pub struct Plane {
    pub width: usize,
    pub height: usize,
    pub data: Vec<f32>,
}

impl Plane {
    pub fn new(width: usize, height: usize) -> Self {
        Self::filled(width, height, 0.0)
    }

    pub fn filled(width: usize, height: usize, value: f32) -> Self {
        Self {
            width,
            height,
            data: vec![value; width * height],
        }
    }

    #[inline]
    pub fn at(&self, x: usize, y: usize) -> f32 {
        self.data[y * self.width + x]
    }

    /// Bilinearly interpolated, clamped at the edges.
    #[inline]
    pub fn sample(&self, x: f32, y: f32) -> f32 {
        // max() before min() turns NaN into 0, so the indices stay in range.
        let x = x.max(0.0).min((self.width - 1) as f32);
        let y = y.max(0.0).min((self.height - 1) as f32);
        let x0 = x as usize;
        let y0 = y as usize;
        let x1 = (x0 + 1).min(self.width - 1);
        let y1 = (y0 + 1).min(self.height - 1);
        let fx = x - x0 as f32;
        let fy = y - y0 as f32;
        // SAFETY: x0, x1 < width and y0, y1 < height, so every index lies within the width × height data.
        let (a, b, c, d) = unsafe {
            (
                *self.data.get_unchecked(y0 * self.width + x0),
                *self.data.get_unchecked(y0 * self.width + x1),
                *self.data.get_unchecked(y1 * self.width + x0),
                *self.data.get_unchecked(y1 * self.width + x1),
            )
        };
        let top = a + (b - a) * fx;
        let bottom = c + (d - c) * fx;
        top + (bottom - top) * fy
    }

    pub fn map(&self, transform: impl Fn(f32) -> f32) -> Self {
        Self {
            width: self.width,
            height: self.height,
            data: self.data.iter().map(|&value| transform(value)).collect(),
        }
    }

    pub fn zip(&self, other: &Plane, combine: impl Fn(f32, f32) -> f32) -> Self {
        Self {
            width: self.width,
            height: self.height,
            data: self.data.iter().zip(&other.data).map(|(&a, &b)| combine(a, b)).collect(),
        }
    }

    pub fn range(&self) -> (f32, f32) {
        self.data.iter().fold((f32::INFINITY, f32::NEG_INFINITY), |(low, high), &value| (low.min(value), high.max(value)))
    }

    /// The value below which `share` of the pixels lie, from a histogram of 4096 bins between the smallest and the largest value.
    pub fn quantile(&self, share: f32) -> f32 {
        const BINS: usize = 4096;
        let (low, high) = self.range();
        if !(high > low) {
            return low;
        }
        let mut counts = vec![0u32; BINS];
        let scale = (BINS - 1) as f32 / (high - low);
        for &value in &self.data {
            counts[((value - low) * scale) as usize] += 1;
        }
        let target = (share.clamp(0.0, 1.0) * self.data.len() as f32) as u64;
        let mut seen = 0u64;
        for (bin, &count) in counts.iter().enumerate() {
            seen += count as u64;
            if seen > target {
                return low + (bin as f32 + 0.5) / scale;
            }
        }
        high
    }

    /// The values divided by their `share` quantile, clamped to 0…1.
    pub fn normalized(&self, share: f32) -> Self {
        let top = self.quantile(share).max(1e-6);
        self.map(|value| (value / top).clamp(0.0, 1.0))
    }

    pub fn write_bytes(&self, out: &mut [u8]) {
        for (target, &value) in out.iter_mut().zip(&self.data) {
            *target = (value.clamp(0.0, 1.0) * 255.0 + 0.5) as u8;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn samples_between_pixels() {
        let plane = Plane { width: 2, height: 2, data: vec![0.0, 1.0, 2.0, 3.0] };
        assert!((plane.sample(0.5, 0.5) - 1.5).abs() < 1e-6);
        assert_eq!(plane.sample(-4.0, f32::NAN), 0.0);
        assert_eq!(plane.sample(9.0, 9.0), 3.0);
    }

    #[test]
    fn normalizes_by_a_quantile() {
        let plane = Plane { width: 100, height: 1, data: (0..100).map(|value| value as f32).collect() };
        let normalized = plane.normalized(0.5);
        assert!((normalized.data[25] - 0.5).abs() < 0.02, "{}", normalized.data[25]);
        assert_eq!(normalized.data[99], 1.0);
        let mut bytes = [0u8; 100];
        normalized.write_bytes(&mut bytes);
        assert_eq!((bytes[0], bytes[99]), (0, 255));
    }
}
