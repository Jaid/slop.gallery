import type {PlanePoint} from '../lib/ornaments.ts'

import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {ornament} from '../lib/frameGeometry.ts'

/** The distance from the planed faces to the stained bed below. */
export const slatDepth = 0.008

/** A row of alternating triangles, closed at either end by a half triangle against a corner block. */
export function fretwork(length: number, depth: number, count: number, fine: boolean) {
  const panel = new Lattice(fine)
  const step = length / count
  const left = -length / 2
  panel.opening([left, 0], [left + step / 2, depth], [left, depth])
  for (let i = 0; i < count; i++) {
    const x = left + i * step
    const root: PlanePoint = [x + step, 0]
    const peak: PlanePoint = [x + step / 2, depth]
    panel.leaf([x, 0], root, peak)
    if (i < count - 1) {
      panel.leaf(peak, root, [peak[0] + step, depth])
    }
  }
  panel.opening([-left, 0], [-left, depth], [-left - step / 2, depth])
  return panel.finish()
}

/** A four-leaf rosette fills the square where two runs meet. */
export function cornerBlock(depth: number, fine: boolean) {
  const panel = new Lattice(fine)
  const corners: Array<PlanePoint> = [[0, 0], [depth, 0], [depth, depth], [0, depth]]
  for (const [i, corner] of corners.entries()) {
    panel.leaf(corner, corners[(i + 1) % 4], [depth / 2, depth / 2])
  }
  return panel.finish()
}

/** A panel of fitted hinoki slats. Model the openings rather than crossing sticks: the top faces tile exactly, with no doubled wood at the three-way joints. */
class Lattice {
  private readonly positions: Array<number> = []
  private readonly uv: Array<number> = []

  constructor(private readonly fine: boolean) {}

  finish() {
    const geometry = new BufferGeometry
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    return ornament(geometry, {
      ownUv: true,
      kind: 1,
    })
  }

  /** The Y joint in one triangle of an asanoha leaf. */
  leaf(a: PlanePoint, b: PlanePoint, c: PlanePoint) {
    const center: PlanePoint = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3]
    this.opening(a, b, center)
    this.opening(b, c, center)
    this.opening(c, a, center)
  }

  /** The three sticks bounding one triangular opening, in counterclockwise order. Offsetting every edge the same distance keeps even the short, angled joints a constant gauge. */
  opening(a: PlanePoint, b: PlanePoint, c: PlanePoint) {
    const points = [a, b, c]
    const sides = points.map(([x, y], i) => Math.hypot(x - points[(i + 1) % 3][0], y - points[(i + 1) % 3][1]))
    const perimeter = sides.reduce((sum, length) => sum + length, 0)
    const center = [0, 1].map(axis => (a[axis] * sides[1] + b[axis] * sides[2] + c[axis] * sides[0]) / perimeter)
    const radius = ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / perimeter
    const inset = (distance: number) => points.map(([x, y]): PlanePoint => [x + (center[0] - x) * distance / radius, y + (center[1] - y) * distance / radius])
    // Half a slat on either side of the joint. Cinematic catches a fine glint on the planed arris, without changing the cut or the gauge of the slat below it.
    const lip = inset(this.fine ? 0.00095 : 0.0012)
    const wall = this.fine ? inset(0.0012) : lip
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3
      const [x, y] = points[i]
      const dx = (points[j][0] - x) / sides[i]
      const dy = (points[j][1] - y) / sides[i]
      // Grain runs along each slat, turning down the reveal rather than stretching across the hole.
      const quad = (outer: Array<PlanePoint>, top: number, inner: Array<PlanePoint>, bottom: number) => {
        for (const [k, ring, z] of [[i, outer, top], [j, outer, top], [j, inner, bottom], [i, outer, top], [j, inner, bottom], [i, inner, bottom]] as const) {
          const [px, py] = ring[k]
          this.positions.push(px, py, z)
          this.uv.push(px * dx + py * dy, py * dx - px * dy - z)
        }
      }
      quad(points, 0, lip, 0)
      if (this.fine) {
        quad(lip, 0, wall, -0.00025)
      }
      quad(wall, this.fine ? -0.00025 : 0, wall, -slatDepth)
    }
  }
}
