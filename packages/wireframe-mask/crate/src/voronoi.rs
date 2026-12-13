//! Lloyd’s relaxation toward a centroidal Voronoi tessellation weighted by a density (Secord 2002): every iteration triangulates the points, walks each point’s Voronoi cell through the circumcenters of its triangles and moves the point to the cell’s weighted centroid, which row-wise prefix sums of the density add up in a handful of operations per row the cell spans.

use delaunator::{EMPTY, Point, Triangulation, next_halfedge, triangulate};

use crate::{plane::Plane, random::Random};

/// Prefix sums of a density and of the density times x along every row, so a row’s span sums in two lookups.
pub struct Moments {
    width: usize,
    height: usize,
    mass: Vec<f64>,
    moment: Vec<f64>,
}

impl Moments {
    pub fn new(density: &Plane) -> Self {
        let (width, height) = (density.width, density.height);
        let stride = width + 1;
        let mut mass = vec![0.0; stride * height];
        let mut moment = vec![0.0; stride * height];
        for y in 0..height {
            let (mut m, mut mx) = (0.0, 0.0);
            for x in 0..width {
                let value = density.at(x, y) as f64;
                m += value;
                mx += value * x as f64;
                mass[y * stride + x + 1] = m;
                moment[y * stride + x + 1] = mx;
            }
        }
        Self { width, height, mass, moment }
    }

    /// The weighted centroid of the pixels whose centers lie inside the convex polygon, or nothing if they weigh nothing.
    pub fn centroid(&self, polygon: &[Point]) -> Option<Point> {
        let (top, bottom) = polygon.iter().fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), point| (low.min(point.y), high.max(point.y)));
        let first = top.ceil().max(0.0);
        let last = bottom.floor().min(self.height as f64 - 1.0);
        if first > last {
            return None;
        }
        let stride = self.width + 1;
        let (mut mass, mut moment_x, mut moment_y) = (0.0, 0.0, 0.0);
        for y in (first as usize)..=(last as usize) {
            let row = y as f64;
            let (mut left, mut right) = (f64::INFINITY, f64::NEG_INFINITY);
            for (index, a) in polygon.iter().enumerate() {
                let b = &polygon[(index + 1) % polygon.len()];
                if (a.y <= row && b.y >= row) || (b.y <= row && a.y >= row) {
                    if a.y == b.y {
                        left = left.min(a.x.min(b.x));
                        right = right.max(a.x.max(b.x));
                    } else {
                        let x = a.x + (row - a.y) * (b.x - a.x) / (b.y - a.y);
                        left = left.min(x);
                        right = right.max(x);
                    }
                }
            }
            // The pixel centers within [left, right), so neighbors sharing an edge don’t both count its pixels.
            let from = left.ceil().clamp(0.0, self.width as f64) as usize;
            let to = right.ceil().clamp(0.0, self.width as f64) as usize;
            if to <= from {
                continue;
            }
            let base = y * stride;
            let span_mass = self.mass[base + to] - self.mass[base + from];
            mass += span_mass;
            moment_x += self.moment[base + to] - self.moment[base + from];
            moment_y += span_mass * row;
        }
        (mass > 1e-12).then(|| Point {
            x: moment_x / mass,
            y: moment_y / mass,
        })
    }
}

fn circumcenter(points: &[Point], triangulation: &Triangulation, triangle: usize) -> Point {
    let a = &points[triangulation.triangles[3 * triangle]];
    let b = &points[triangulation.triangles[3 * triangle + 1]];
    let c = &points[triangulation.triangles[3 * triangle + 2]];
    let (dx, dy) = (b.x - a.x, b.y - a.y);
    let (ex, ey) = (c.x - a.x, c.y - a.y);
    let (bl, cl) = (dx * dx + dy * dy, ex * ex + ey * ey);
    let d = 0.5 / (dx * ey - dy * ex);
    Point {
        x: a.x + (ey * bl - dy * cl) * d,
        y: a.y + (dx * cl - ex * bl) * d,
    }
}

/// Moves every point but the first `fixed` to the weighted centroid of its Voronoi cell within the density’s pixels, `iterations` times. Four far points round the image keep every cell closed, the image’s edge cutting off what lies beyond.
pub fn relax(points: &mut [Point], fixed: usize, density: &Plane, iterations: usize) {
    if points.len() <= fixed || iterations == 0 {
        return;
    }
    // In bands from top to bottom, so that neighboring cells sum neighboring rows of the moments rather than jumping across the picture between misses of the cache. Relaxing moves the points too little to scramble that order.
    let band = (density.width.max(density.height) as f64 / 64.0).max(4.0);
    points[fixed..].sort_by(|a, b| ((a.y / band).floor(), a.x).partial_cmp(&((b.y / band).floor(), b.x)).unwrap_or(std::cmp::Ordering::Equal));
    let moments = Moments::new(density);
    let far = density.width.max(density.height) as f64 * 16.0;
    let (width, height) = (density.width as f64, density.height as f64);
    let ghosts = [
        Point { x: -far, y: -far },
        Point { x: width + far, y: -far },
        Point { x: width + far, y: height + far },
        Point { x: -far, y: height + far },
    ];
    let mut all = Vec::with_capacity(points.len() + ghosts.len());
    let mut polygon = Vec::with_capacity(16);
    for _ in 0..iterations {
        all.clear();
        all.extend(points.iter().map(|point| Point { x: point.x, y: point.y }));
        all.extend(ghosts.iter().map(|point| Point { x: point.x, y: point.y }));
        let triangulation = triangulate(&all);
        if triangulation.triangles.is_empty() {
            return;
        }
        let centers: Vec<Point> = (0..triangulation.len()).map(|triangle| circumcenter(&all, &triangulation, triangle)).collect();
        let mut incoming = vec![EMPTY; all.len()];
        for edge in 0..triangulation.triangles.len() {
            let end = triangulation.triangles[next_halfedge(edge)];
            if incoming[end] == EMPTY || triangulation.halfedges[edge] == EMPTY {
                incoming[end] = edge;
            }
        }
        for index in fixed..points.len() {
            let start = incoming[index];
            if start == EMPTY {
                continue;
            }
            polygon.clear();
            let mut edge = start;
            let closed = loop {
                let center = &centers[edge / 3];
                polygon.push(Point { x: center.x, y: center.y });
                let opposite = triangulation.halfedges[next_halfedge(edge)];
                if opposite == EMPTY {
                    break false;
                }
                edge = opposite;
                if edge == start {
                    break true;
                }
            };
            if !closed || polygon.len() < 3 {
                continue;
            }
            if let Some(centroid) = moments.centroid(&polygon) {
                points[index] = centroid;
            }
        }
    }
}

/// `count` points scattered at random with the density’s odds, its largest value always accepted.
pub fn scatter(density: &Plane, count: usize, random: &mut Random, points: &mut Vec<Point>) {
    let top = density.range().1;
    if !(top > 0.0) {
        return;
    }
    let (width, height) = (density.width as f32, density.height as f32);
    let mut attempts = 0usize;
    let limit = count.saturating_mul(400).max(10_000);
    let target = points.len() + count;
    while points.len() < target && attempts < limit {
        attempts += 1;
        let x = random.float() * width - 0.5;
        let y = random.float() * height - 0.5;
        if random.float() * top < density.sample(x, y) {
            points.push(Point { x: x as f64, y: y as f64 });
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn centroid_of_a_uniform_square() {
        let moments = Moments::new(&Plane::filled(20, 20, 1.0));
        let square = [Point { x: 2.0, y: 3.0 }, Point { x: 8.0, y: 3.0 }, Point { x: 8.0, y: 9.0 }, Point { x: 2.0, y: 9.0 }];
        let centroid = moments.centroid(&square).unwrap();
        assert!((centroid.x - 4.5).abs() < 1e-9 && (centroid.y - 6.0).abs() < 1e-9, "{} {}", centroid.x, centroid.y);
    }

    #[test]
    fn relaxed_points_spread_evenly() {
        let density = Plane::filled(96, 96, 1.0);
        let mut points = Vec::new();
        scatter(&density, 64, &mut Random::new(7), &mut points);
        relax(&mut points, 0, &density, 40);
        let nearest: Vec<f64> = points
            .iter()
            .map(|a| points.iter().filter(|b| !std::ptr::eq(*b, a)).map(|b| ((a.x - b.x).powi(2) + (a.y - b.y).powi(2)).sqrt()).fold(f64::INFINITY, f64::min))
            .collect();
        let mean = nearest.iter().sum::<f64>() / nearest.len() as f64;
        let spread = (nearest.iter().map(|distance| (distance - mean).powi(2)).sum::<f64>() / nearest.len() as f64).sqrt();
        assert!(spread / mean < 0.12, "nearest neighbors vary by {}", spread / mean);
        assert!(points.iter().all(|point| point.x >= -0.5 && point.x <= 95.5 && point.y >= -0.5 && point.y <= 95.5));
    }
}
