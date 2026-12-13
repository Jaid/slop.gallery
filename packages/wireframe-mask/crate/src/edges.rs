//! Thin edges as Canny draws them, and points spread along them.

use crate::plane::Plane;

/// The ridges of the gradient’s `magnitude` (normalized to 0…1): pixels at least as strong as their neighbors across the edge, at least `low` and connected to one at least `high`, keeping their strength; 0 elsewhere.
pub fn ridges(gx: &Plane, gy: &Plane, magnitude: &Plane, low: f32, high: f32) -> Plane {
    let (width, height) = (magnitude.width, magnitude.height);
    let mut thin = Plane::new(width, height);
    for y in 0..height {
        for x in 0..width {
            let index = y * width + x;
            let strength = magnitude.data[index];
            if strength < low {
                continue;
            }
            let (dx, dy) = (gx.data[index], gy.data[index]);
            let length = (dx * dx + dy * dy).sqrt();
            if length <= 0.0 {
                continue;
            }
            let (nx, ny) = (dx / length, dy / length);
            let (px, py) = (x as f32, y as f32);
            if strength >= magnitude.sample(px + nx, py + ny) && strength > magnitude.sample(px - nx, py - ny) {
                thin.data[index] = strength;
            }
        }
    }
    // Hysteresis: keep what connects to a strong pixel, 8-connected.
    let mut kept = Plane::new(width, height);
    let mut stack: Vec<usize> = (0..width * height).filter(|&index| thin.data[index] >= high).collect();
    for &index in &stack {
        kept.data[index] = thin.data[index];
    }
    while let Some(index) = stack.pop() {
        let (x, y) = ((index % width) as isize, (index / width) as isize);
        for (dx, dy) in [(-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)] {
            let (nx, ny) = (x + dx, y + dy);
            if nx < 0 || ny < 0 || nx >= width as isize || ny >= height as isize {
                continue;
            }
            let neighbor = ny as usize * width + nx as usize;
            if thin.data[neighbor] > 0.0 && kept.data[neighbor] == 0.0 {
                kept.data[neighbor] = thin.data[neighbor];
                stack.push(neighbor);
            }
        }
    }
    kept
}

/// Points on the ridges at least `spacing` apart, the strongest first.
pub fn spread(ridges: &Plane, spacing: f32) -> Vec<(f32, f32)> {
    let (width, height) = (ridges.width, ridges.height);
    let mut candidates: Vec<(f32, usize)> = ridges.data.iter().enumerate().filter(|(_, strength)| **strength > 0.0).map(|(index, &strength)| (strength, index)).collect();
    candidates.sort_by(|a, b| b.0.total_cmp(&a.0));
    let cell = spacing.max(1.0);
    let columns = (width as f32 / cell).ceil() as usize + 1;
    let rows = (height as f32 / cell).ceil() as usize + 1;
    let mut grid: Vec<Vec<(f32, f32)>> = vec![Vec::new(); columns * rows];
    let mut points = Vec::new();
    let limit = spacing * spacing;
    for (_, index) in candidates {
        let (x, y) = ((index % width) as f32, (index / width) as f32);
        let (column, row) = ((x / cell) as usize, (y / cell) as usize);
        let crowded = (row.saturating_sub(1)..=(row + 1).min(rows - 1))
            .any(|r| (column.saturating_sub(1)..=(column + 1).min(columns - 1)).any(|c| grid[r * columns + c].iter().any(|&(ox, oy)| (ox - x).powi(2) + (oy - y).powi(2) < limit)));
        if !crowded {
            grid[row * columns + column].push((x, y));
            points.push((x, y));
        }
    }
    points
}
