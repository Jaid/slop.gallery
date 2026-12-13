//! The wireframe: the picture as the triangle mesh a modeler would build of it. Vertices are traced along the picture’s edges, the rest spread as a centroidal Voronoi tessellation of a density that is high near detail and low where the picture is plain, and their Delaunay triangulation is drawn with a dot on every vertex. Lines running along an edge light up fully, the rest of the mesh stays dimmer, so the subject shows through the mesh.
//!
//! Every length is given for a picture 1024 pixels along its longer side and scales with the picture, so a mask looks the same at any size, only finer.

use delaunator::{EMPTY, Point, next_halfedge, triangulate};

use crate::{
    blur, color, draw, edges, gradient,
    math::{Table, scale, smoothstep},
    plane::Plane,
    random::Random,
    voronoi,
};

/// How the mesh is laid out and drawn. The TypeScript side passes them as floats in the order of the fields.
#[derive(Clone, Debug, PartialEq)]
pub struct Options {
    /// the shortest edge of the mesh, in pixels at 1024
    pub spacing: f32,
    /// how many times longer the edges grow where the picture is plain
    pub range: f32,
    /// how sharply the fine mesh gathers on detail
    pub focus: f32,
    /// Lloyd iterations evening out the triangles
    pub relax: f32,
    /// how far apart the vertices traced along edges are, in pixels at 1024, 0 for none
    pub trace: f32,
    /// the width of the lines, in pixels at 1024
    pub width: f32,
    /// the radius of the vertices’ dots, in pixels at 1024, 0 for none
    pub vertices: f32,
    /// the brightness of lines away from edges, 0 to 1
    pub mesh: f32,
}

impl Default for Options {
    fn default() -> Self {
        Self {
            spacing: 9.0,
            range: 5.0,
            focus: 1.0,
            relax: 10.0,
            trace: 9.0,
            width: 1.5,
            vertices: 1.8,
            mesh: 0.45,
        }
    }
}

impl Options {
    pub const COUNT: usize = 8;

    /// The options in the order of the fields, each that is missing or not finite taking its default.
    pub fn from_slice(values: &[f32]) -> Self {
        let defaults = Self::default();
        let get = |index: usize, fallback: f32| values.get(index).copied().filter(|value| value.is_finite()).unwrap_or(fallback);
        Self {
            spacing: get(0, defaults.spacing),
            range: get(1, defaults.range),
            focus: get(2, defaults.focus),
            relax: get(3, defaults.relax),
            trace: get(4, defaults.trace),
            width: get(5, defaults.width),
            vertices: get(6, defaults.vertices),
            mesh: get(7, defaults.mesh),
        }
    }
}

/// a point for every hexagon’s worth of area, √3/2 d² for points d apart
const AREA_PER_POINT: f64 = 0.866;

/// The wireframe of the `width` × `height` RGBA picture, 0 for nothing and 1 for full light, faded out where the picture is transparent; nothing for a picture without pixels or too few bytes.
pub fn mask(rgba: &[u8], width: usize, height: usize, options: &Options) -> Option<Plane> {
    if width == 0 || height == 0 || rgba.len() < width * height * 4 {
        return None;
    }
    let rgba = &rgba[..width * height * 4];
    let mut mask = draw_mesh(rgba, width, height, options);
    if let Some(coverage) = color::coverage(rgba, width, height) {
        for (value, &share) in mask.data.iter_mut().zip(&coverage.data) {
            *value *= share;
        }
    }
    Some(mask)
}

fn draw_mesh(rgba: &[u8], width: usize, height: usize, options: &Options) -> Plane {
    let scale = scale(width, height);
    let spacing = options.spacing.max(2.0) * scale;
    let range = options.range.max(1.0);
    let focus = options.focus.max(0.05);
    let iterations = options.relax.clamp(0.0, 100.0) as usize;
    let trace = options.trace.max(0.0) * scale;
    let half = options.width.max(0.1) * scale / 2.0;
    let dot = options.vertices.max(0.0) * scale;
    let mesh = options.mesh.clamp(0.0, 1.0);

    // Every plane goes as soon as it served, as a WebAssembly module’s memory never shrinks again: the most it held stays taken.
    let (gx, gy) = gradient::scharr(&blur::gaussian(&color::lightness(rgba, width, height), 1.2 * scale));
    let strength = gradient::magnitude(&gx, &gy).normalized(0.98);
    // how long the mesh’s edges should be at every pixel
    let local = {
        let length = Table::new(0.0, 1.0, |value| spacing * range.powf(1.0 - value.powf(focus)));
        blur::gaussian(&strength, 3.0 * scale).normalized(0.97).map(|value| length.get(value))
    };
    let density = local.map(|length| 1.0 / (length * length));

    let mut points = border(width, height, &local);
    let traced = if trace > 0.0 { edges::spread(&edges::ridges(&gx, &gy, &strength, 0.14, 0.32), trace) } else { Vec::new() };
    drop((gx, gy));
    points.extend(traced.iter().map(|&(x, y)| Point { x: x as f64, y: y as f64 }));
    let fixed = points.len();
    // As many as the density asks for over the whole picture: the traced points only line its edges, so taking them off would starve the plain parts.
    let wanted = (density.data.iter().map(|&value| value as f64).sum::<f64>() / AREA_PER_POINT).min(150_000.0) as usize;
    voronoi::scatter(&density, wanted, &mut Random::new(0x771e_f2a3), &mut points);
    voronoi::relax(&mut points, fixed, &density, iterations);
    drop(density);
    let points = thin(points, fixed, &local, spacing);
    drop(local);

    // How brightly a line or vertex shines: fully along an edge, `mesh` away from them.
    let lit = |strength: f32| mesh + (1.0 - mesh) * smoothstep(0.12, 0.5, strength);
    let soft = blur::gaussian(&strength, scale);
    drop(strength);
    let triangulation = triangulate(&points);
    let mut canvas = Plane::new(width, height);
    for edge in 0..triangulation.triangles.len() {
        let opposite = triangulation.halfedges[edge];
        if opposite != EMPTY && opposite < edge {
            continue;
        }
        let a = &points[triangulation.triangles[edge]];
        let b = &points[triangulation.triangles[next_halfedge(edge)]];
        let (a, b) = ((a.x as f32, a.y as f32), (b.x as f32, b.y as f32));
        let along = [0.1, 0.3, 0.5, 0.7, 0.9].iter().map(|&t| soft.sample(a.0 + (b.0 - a.0) * t, a.1 + (b.1 - a.1) * t)).sum::<f32>() / 5.0;
        draw::segment(&mut canvas, a, b, half, lit(along));
    }
    if dot > 0.0 {
        for point in &points {
            let (x, y) = (point.x as f32, point.y as f32);
            draw::disc(&mut canvas, (x, y), dot, lit(soft.sample(x, y)));
        }
    }
    canvas
}

/// Points along the picture’s edge, its corners among them, as far apart as the mesh’s edges there, which stay where they are.
fn border(width: usize, height: usize, local: &Plane) -> Vec<Point> {
    let (right, bottom) = ((width - 1) as f32, (height - 1) as f32);
    let corners = [(0.0, 0.0), (right, 0.0), (right, bottom), (0.0, bottom)];
    let mut points = Vec::new();
    for side in 0..4 {
        let (ax, ay) = corners[side];
        let (bx, by) = corners[(side + 1) % 4];
        let length = ((bx - ax) * (bx - ax) + (by - ay) * (by - ay)).sqrt();
        if length <= 0.0 {
            continue;
        }
        let at = |along: f32| (ax + (bx - ax) * along / length, ay + (by - ay) * along / length);
        let mut stops = vec![0.0];
        let mut along = 0.0;
        loop {
            let (x, y) = at(along);
            along += local.sample(x, y);
            if along >= length - 0.5 * local.sample(bx, by) {
                break;
            }
            stops.push(along);
        }
        // Spread evenly, so the last gap before the next corner isn’t a sliver.
        let stretch = length / along.max(1e-3);
        for stop in stops {
            let (x, y) = at((stop * stretch).min(length));
            points.push(Point { x: x as f64, y: y as f64 });
        }
    }
    points
}

/// The points without those closer than 0.4 mesh edges to one kept before them, the fixed ones all kept, so that no slivers remain.
fn thin(points: Vec<Point>, fixed: usize, local: &Plane, spacing: f32) -> Vec<Point> {
    let cell = spacing.max(1.0);
    let columns = (local.width as f32 / cell).ceil() as usize + 2;
    let rows = (local.height as f32 / cell).ceil() as usize + 2;
    let mut grid: Vec<Vec<usize>> = vec![Vec::new(); columns * rows];
    let place = |x: f64, y: f64| (((x as f32 + 0.5) / cell).floor().clamp(0.0, (columns - 1) as f32) as usize, ((y as f32 + 0.5) / cell).floor().clamp(0.0, (rows - 1) as f32) as usize);
    let mut kept: Vec<Point> = Vec::with_capacity(points.len());
    for (index, point) in points.into_iter().enumerate() {
        let (column, row) = place(point.x, point.y);
        if index >= fixed {
            let room = 0.4 * local.sample(point.x as f32, point.y as f32);
            let cells = (room / cell).ceil() as usize;
            let crowded = (row.saturating_sub(cells)..=(row + cells).min(rows - 1)).any(|r| {
                (column.saturating_sub(cells)..=(column + cells).min(columns - 1)).any(|c| {
                    grid[r * columns + c].iter().any(|&other| {
                        let other: &Point = &kept[other];
                        (((other.x - point.x).powi(2) + (other.y - point.y).powi(2)).sqrt() as f32) < room
                    })
                })
            });
            if crowded {
                continue;
            }
        }
        grid[row * columns + column].push(kept.len());
        kept.push(point);
    }
    kept
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A test card: a soft gradient with a dark disc and a bright square.
    fn card(width: usize, height: usize, alpha: u8) -> Vec<u8> {
        let mut rgba = Vec::with_capacity(width * height * 4);
        for y in 0..height {
            for x in 0..width {
                let (u, v) = (x as f32 / width as f32, y as f32 / height as f32);
                let disc = (u - 0.35).powi(2) + (v - 0.5).powi(2) < 0.04;
                let square = (0.6..0.85).contains(&u) && (0.2..0.45).contains(&v);
                let value = if disc { 20.0 } else if square { 240.0 } else { 70.0 + 120.0 * u };
                rgba.extend([value as u8, (value * 0.8 + 30.0) as u8, (200.0 - value * 0.5) as u8, alpha]);
            }
        }
        rgba
    }

    #[test]
    fn options_fall_back_to_their_defaults() {
        assert_eq!(Options::from_slice(&[]), Options::default());
        let options = Options::from_slice(&[4.0, f32::NAN]);
        assert_eq!((options.spacing, options.range, options.mesh), (4.0, 5.0, 0.45));
    }

    #[test]
    fn draws_a_mesh_that_lights_the_edges() {
        let (width, height) = (640, 480);
        let rgba = card(width, height, 255);
        let drawn = mask(&rgba, width, height, &Options::default()).unwrap();
        let lit = drawn.data.iter().filter(|&&value| value > 0.2).count() as f32 / drawn.data.len() as f32;
        assert!((0.05..0.5).contains(&lit), "{lit} of the pixels lit");
        // The disc’s rim is an edge, its middle is plain: the lines and vertices along the rim shine fully, the mesh inside dimmer.
        let around = |x: f32, y: f32| (-2..=2).flat_map(|dy| (-2..=2).map(move |dx| (dx, dy))).map(|(dx, dy)| drawn.at((x as isize + dx) as usize, (y as isize + dy) as usize)).fold(0.0f32, f32::max);
        let rim = (0..72)
            .map(|step| {
                let angle = step as f32 / 72.0 * std::f32::consts::TAU;
                around(0.35 * width as f32 + 0.2 * height as f32 * angle.cos(), 0.5 * height as f32 + 0.2 * height as f32 * angle.sin())
            })
            .fold(0.0f32, f32::max);
        assert!(rim > 0.9, "the rim shines {rim}");
        let inside = (0..20).flat_map(|y| (0..20).map(move |x| (x, y))).map(|(x, y)| drawn.at(214 + x, 230 + y)).fold(0.0f32, f32::max);
        assert!((0.1..0.8).contains(&inside), "the middle shines {inside}");
        assert_eq!(drawn, mask(&rgba, width, height, &Options::default()).unwrap(), "not deterministic");
    }

    #[test]
    fn fades_with_transparency() {
        let (width, height) = (320, 240);
        let opaque = mask(&card(width, height, 255), width, height, &Options::default()).unwrap();
        let clear = mask(&card(width, height, 0), width, height, &Options::default()).unwrap();
        assert!(opaque.data.iter().any(|&value| value > 0.25));
        assert!(clear.data.iter().all(|&value| value == 0.0));
    }

    #[test]
    fn refuses_a_picture_without_pixels() {
        assert!(mask(&[], 0, 4, &Options::default()).is_none());
        assert!(mask(&[0; 12], 2, 2, &Options::default()).is_none());
    }
}
