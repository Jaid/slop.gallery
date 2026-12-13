//! Gaussian blurs, clamped at the edges: a sampled kernel up to σ 2.5, three box blurs beyond, whose cost doesn’t grow with σ. The box blurs’ running sums can drift by a rounding error, so a blur of values that are never negative may be, by 1e-8 or so: clamp before a power.

use crate::plane::Plane;

/// the σ up to which a sampled kernel, 6σ + 1 taps, costs less than three box blurs
const KERNEL_LIMIT: f32 = 2.5;

pub fn gaussian(plane: &Plane, sigma: f32) -> Plane {
    gaussian_xy(plane, sigma, sigma)
}

/// Blurred by `sigma_x` along the rows and by `sigma_y` along the columns.
fn gaussian_xy(plane: &Plane, sigma_x: f32, sigma_y: f32) -> Plane {
    let rows = along_rows(plane, sigma_x);
    along_columns(&rows, sigma_y)
}

fn along_rows(plane: &Plane, sigma: f32) -> Plane {
    if sigma < 0.3 {
        return plane.clone();
    }
    if sigma <= KERNEL_LIMIT {
        return convolve_rows(plane, &kernel(sigma));
    }
    box_sizes(sigma).iter().fold(plane.clone(), |blurred, &size| box_rows(&blurred, size / 2))
}

fn along_columns(plane: &Plane, sigma: f32) -> Plane {
    if sigma < 0.3 {
        return plane.clone();
    }
    if sigma <= KERNEL_LIMIT {
        return convolve_columns(plane, &kernel(sigma));
    }
    box_sizes(sigma).iter().fold(plane.clone(), |blurred, &size| box_columns(&blurred, size / 2))
}

/// A normalized Gaussian kernel reaching 3σ to either side.
fn kernel(sigma: f32) -> Vec<f32> {
    let radius = (3.0 * sigma).ceil() as isize;
    let weights: Vec<f32> = (-radius..=radius).map(|offset| (-(offset * offset) as f32 / (2.0 * sigma * sigma)).exp()).collect();
    let sum: f32 = weights.iter().sum();
    weights.into_iter().map(|weight| weight / sum).collect()
}

fn convolve_rows(plane: &Plane, kernel: &[f32]) -> Plane {
    let (width, height) = (plane.width, plane.height);
    let radius = kernel.len() / 2;
    let mut out = Plane::new(width, height);
    let mut padded = vec![0.0f32; width + 2 * radius];
    for y in 0..height {
        let row = &plane.data[y * width..(y + 1) * width];
        for (index, slot) in padded.iter_mut().enumerate() {
            *slot = row[(index as isize - radius as isize).clamp(0, width as isize - 1) as usize];
        }
        let target = &mut out.data[y * width..(y + 1) * width];
        for (offset, &weight) in kernel.iter().enumerate() {
            let source = &padded[offset..offset + width];
            for (value, &sample) in target.iter_mut().zip(source) {
                *value += weight * sample;
            }
        }
    }
    out
}

fn convolve_columns(plane: &Plane, kernel: &[f32]) -> Plane {
    let (width, height) = (plane.width, plane.height);
    let radius = kernel.len() as isize / 2;
    let mut out = Plane::new(width, height);
    for y in 0..height {
        let target = &mut out.data[y * width..(y + 1) * width];
        for (offset, &weight) in kernel.iter().enumerate() {
            let source_y = (y as isize + offset as isize - radius).clamp(0, height as isize - 1) as usize;
            let source = &plane.data[source_y * width..(source_y + 1) * width];
            for (value, &sample) in target.iter_mut().zip(source) {
                *value += weight * sample;
            }
        }
    }
    out
}

/// The sizes of three box blurs that together approximate a Gaussian of `sigma` (Kovesi’s recipe).
fn box_sizes(sigma: f32) -> [usize; 3] {
    let passes = 3.0;
    let ideal = (12.0 * sigma * sigma / passes + 1.0).sqrt();
    let mut lower = ideal.floor() as i32;
    if lower % 2 == 0 {
        lower -= 1;
    }
    let upper = lower + 2;
    let lower_f = lower as f32;
    let lower_count = ((12.0 * sigma * sigma - passes * lower_f * lower_f - 4.0 * passes * lower_f - 3.0 * passes) / (-4.0 * lower_f - 4.0)).round() as i32;
    [0, 1, 2].map(|pass| (if pass < lower_count { lower } else { upper }).max(1) as usize)
}

fn box_rows(plane: &Plane, radius: usize) -> Plane {
    let (width, height) = (plane.width, plane.height);
    let mut out = Plane::new(width, height);
    let norm = 1.0 / (2 * radius + 1) as f32;
    let last = width as isize - 1;
    let r = radius as isize;
    for y in 0..height {
        let row = &plane.data[y * width..(y + 1) * width];
        let at = |x: isize| row[x.clamp(0, last) as usize];
        let mut sum: f32 = (-r..=r).map(at).sum();
        let target = &mut out.data[y * width..(y + 1) * width];
        for (x, value) in target.iter_mut().enumerate() {
            *value = sum * norm;
            let x = x as isize;
            sum += at(x + r + 1) - at(x - r);
        }
    }
    out
}

fn box_columns(plane: &Plane, radius: usize) -> Plane {
    let (width, height) = (plane.width, plane.height);
    let mut out = Plane::new(width, height);
    let norm = 1.0 / (2 * radius + 1) as f32;
    let last = height as isize - 1;
    let r = radius as isize;
    let row = |y: isize| {
        let y = y.clamp(0, last) as usize;
        &plane.data[y * width..(y + 1) * width]
    };
    let mut sum = vec![0.0f32; width];
    for offset in -r..=r {
        for (total, &sample) in sum.iter_mut().zip(row(offset)) {
            *total += sample;
        }
    }
    for y in 0..height {
        let target = &mut out.data[y * width..(y + 1) * width];
        for (value, &total) in target.iter_mut().zip(&sum) {
            *value = total * norm;
        }
        let y = y as isize;
        let (entering, leaving) = (row(y + r + 1), row(y - r));
        for ((total, &add), &remove) in sum.iter_mut().zip(entering).zip(leaving) {
            *total += add - remove;
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_a_constant() {
        let plane = Plane::filled(64, 48, 0.25);
        for sigma in [0.8, 3.0, 9.0] {
            let blurred = gaussian(&plane, sigma);
            assert!(blurred.data.iter().all(|&value| (value - 0.25).abs() < 1e-4), "σ {sigma}");
        }
    }

    #[test]
    fn spreads_a_dot_like_a_gaussian() {
        for sigma in [2.0f32, 6.0] {
            let mut plane = Plane::new(101, 101);
            plane.data[50 * 101 + 50] = 1.0;
            let blurred = gaussian(&plane, sigma);
            let total: f32 = blurred.data.iter().sum();
            assert!((total - 1.0).abs() < 1e-3);
            let variance: f32 = (0..101).map(|x| blurred.at(x, 50) / blurred.data[50 * 101..51 * 101].iter().sum::<f32>() * (x as f32 - 50.0).powi(2)).sum();
            assert!((variance.sqrt() - sigma).abs() < 0.25, "σ {sigma}: {}", variance.sqrt());
        }
    }
}
