import type {FacetVertex} from '../lib/FacetedOrnament.ts'
import type {PlanePoint} from '../lib/ornaments.ts'

import FacetedOrnament from '../lib/FacetedOrnament.ts'

export const lattice = {
  from: 0.016,
  to: 0.096,
  floor: -0.053,
  face: -0.042,
}
const bandWidth = lattice.to - lattice.from
const halfSlat = 0.00155
const bevel = 0.00055
/** Six four-sided leaves, six triangular gaps in the star and two between stars, four triangles per aperture edge, on each of two opposite rails. */
export const latticeTrianglesPerPairRepeat = 2 * (6 * 16 + 8 * 12)
/** Two extra triangular gaps at the ends of each of four rails and four triangles in each corner key. */
export const latticeEndTriangles = (4 * 2 + 4 * 4) * 12

/** One inset rail with six-leaf stars and triangular spacers. The rails stop at square corner keys. */
export function latticeRail(length: number, repeats: number, fine: boolean) {
  const mesh = new FacetedOrnament
  const pitch = length / repeats
  const middle = bandWidth / 2
  const left: PlanePoint = [-length / 2, middle]
  let before = left
  let low: PlanePoint = [left[0], 0]
  let high: PlanePoint = [left[0], bandWidth]
  for (let i = 0; i < repeats; i++) {
    const x = pitch * (i + 0.5) - length / 2
    const right: PlanePoint = [pitch * (i + 1) - length / 2, middle]
    const bottomLeft: PlanePoint = [x - pitch / 4, 0]
    const topLeft: PlanePoint = [x - pitch / 4, bandWidth]
    const bottomRight: PlanePoint = [x + pitch / 4, 0]
    const topRight: PlanePoint = [x + pitch / 4, bandWidth]
    hempLeaf(mesh, [right, topRight, topLeft, before, bottomLeft, bottomRight], [x, middle], fine)
    aperture(mesh, [low, bottomLeft, before], fine)
    aperture(mesh, [before, topLeft, high], fine)
    before = right
    low = bottomRight
    high = topRight
  }
  aperture(mesh, [low, [length / 2, 0], before], fine)
  aperture(mesh, [before, [length / 2, bandWidth], high], fine)
  return mesh.geometry({kind: 1})
}

/** A diagonal key where the right-angled rails meet, with four little openings inside the square border. */
export function latticeKey(fine: boolean) {
  const mesh = new FacetedOrnament
  const h = bandWidth / 2
  const corners: ReadonlyArray<PlanePoint> = [[-h, -h], [h, -h], [h, h], [-h, h]]
  for (let i = 0; i < corners.length; i++) {
    aperture(mesh, [corners[i], corners[(i + 1) % corners.length], [0, 0]], fine)
  }
  return mesh.geometry({kind: 2})
}
/** An opening between several slats. Top faces partition the area up to each slat’s centerline; neighboring polygons meet there without overlapping. */
function aperture(mesh: FacetedOrnament, polygon: ReadonlyArray<PlanePoint>, fine: boolean) {
  const count = polygon.length
  const edges = polygon.map(([ax, ay], i): PlanePoint => {
    const [bx, by] = polygon[(i + 1) % count]
    const scale = 1 / Math.hypot(bx - ax, by - ay)
    return [(bx - ax) * scale, (by - ay) * scale]
  })
  const cx = polygon.reduce((sum, p) => sum + p[0], 0) / count
  const cy = polygon.reduce((sum, p) => sum + p[1], 0) / count
  const clearance = Math.min(...polygon.map(([x, y], i) => (cy - y) * edges[i][0] - (cx - x) * edges[i][1]))
  // Inset parallel to each edge, and keep a hole even when a very short rail compresses its corner cells.
  const inset = (distance: number) => polygon.map(([x, y], i): PlanePoint => {
    const [ax, ay] = edges[(i + count - 1) % count]
    const [bx, by] = edges[i]
    const scale = Math.min(clearance * 0.55, distance) / (1 + ax * bx + ay * by)
    return [x - (ay + by) * scale, y + (ax + bx) * scale]
  })
  const lip = inset(halfSlat)
  const inside = inset(halfSlat + bevel)
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count
    // The grain follows each slat, with the same direction on both sides of its centerline.
    const [along, across] = edges[i]
    const sign = along > 1e-8 || Math.abs(along) <= 1e-8 && across > 0 ? 1 : -1
    const [dx, dy] = [along * sign, across * sign]
    const vertex = ([x, y]: PlanePoint, z: number, cavity = 0): FacetVertex => [x, y, z, x * dx + y * dy, y * dx - x * dy + 0.7 * z, cavity]
    const near = vertex(lip[i], lattice.face, -0.24)
    const far = vertex(lip[j], lattice.face, -0.24)
    const foot = vertex(inside[i], lattice.floor - 0.001, 1)
    const toe = vertex(inside[j], lattice.floor - 0.001, 1)
    mesh.quad(vertex(polygon[i], lattice.face), vertex(polygon[j], lattice.face), far, near)
    if (fine) {
      const shoulder = vertex(inside[i], lattice.face - bevel, 0.1)
      const end = vertex(inside[j], lattice.face - bevel, 0.1)
      mesh.quad(near, far, end, shoulder)
      mesh.quad(shoulder, end, toe, foot)
    } else {
      mesh.quad(near, far, toe, foot)
    }
  }
}
/** A full asanoha star: six pointed leaf openings around the hub and one triangular gap between each pair. */
function hempLeaf(mesh: FacetedOrnament, hexagon: ReadonlyArray<PlanePoint>, hub: PlanePoint, fine: boolean) {
  const inner = hexagon.map(([x, y], i): PlanePoint => {
    const next = hexagon[(i + 1) % hexagon.length]
    return [hub[0] + (x + next[0] - 2 * hub[0]) * 0.28, hub[1] + (y + next[1] - 2 * hub[1]) * 0.28]
  })
  for (let i = 0; i < hexagon.length; i++) {
    const j = (i + 1) % hexagon.length
    aperture(mesh, [hub, inner[(i + hexagon.length - 1) % hexagon.length], hexagon[i], inner[i]], fine)
    aperture(mesh, [hexagon[i], hexagon[j], inner[i]], fine)
  }
}
