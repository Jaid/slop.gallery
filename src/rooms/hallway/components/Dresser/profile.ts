import type {Vec3} from 'math'
import type {Material} from 'three/webgpu'

import {BufferAttribute, BufferGeometry, ShapeUtils, Vector2} from 'three/webgpu'

/** Cabinetmaker’s dimensions in millimeters, x across, y up, z toward the visitor. A section is drawn on the front unless laid flat or taken round a corner. */
export type Point = readonly [number, number]
export type Face = (x: number, y: number, z: number) => Vec3
export type Outline = (inset: number) => Array<Point>
export const front: Face = (x, y, z) => [x, y, z]
export const level: Face = (x, y, z) => [x, z, -y]
export const both = [-1, 1] as const
export const tau = 2 * Math.PI
export const ring = (count: number, point: (angle: number) => Point) => Array.from({length: count}, (_, i) => point(tau * i / count))
export const oval = (x: number, y: number, rx: number, ry: number, count = 24) => ring(count, angle => [x + rx * Math.cos(angle), y + ry * Math.sin(angle)])

type Section = ReadonlyArray<readonly [finish: Surface, inset: number, depth: number]>

/** Concentric rectangles with true quarter-round corners; counterclockwise, starting on the bottom right. */
export function rectangle(x: number, y: number, width: number, height: number, radius = 0, steps = 4): Outline {
  const w = width / 2
  const h = height / 2
  if (!radius) {
    return d => [[x + w - d, y - h + d], [x + w - d, y + h - d], [x - w + d, y + h - d], [x - w + d, y - h + d]]
  }
  return d => {
    const path: Array<Point> = []
    const r = Math.max(1, radius - d)
    for (let i = 0; i < 4; i++) {
      const cx = x + (i < 2 ? 1 : -1) * (w - d - r)
      const cy = y + (i === 0 || i === 3 ? -1 : 1) * (h - d - r)
      for (let j = 0; j <= steps; j++) {
        const a = (i - 1 + j / steps) * Math.PI / 2
        path.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
      }
    }
    return path
  }
}

/** Sweep a section from back to face. Each point gives the finish of the strip running from there to the next. */
export function profile(path: Outline, place: Face, section: Section, smooth = false) {
  const loop = ([, d, z]: Section[number]) => path(d).map(([x, y]) => place(x, y, z))
  let previous = loop(section[0])
  for (let i = 1; i < section.length; i++) {
    const next = loop(section[i])
    section[i - 1][0].band(previous, next, smooth)
    previous = next
  }
}
/** Turn from a list of radii and heights, capping the last one. */
export function turn(place: Face, count: number, section: Section) {
  const circle = (r: number) => oval(0, 0, r, r, count)
  profile(circle, place, section, true)
  const [finish, radius, depth] = section.at(-1)!
  finish.cap(circle(radius).map(([x, y]) => place(x, y, depth)))
}

/** One indexed mesh per finish. Draw straight into the batch rather than making, welding and merging hundreds of little geometries. */
export class Surface {
  readonly indices: Array<number> = []
  readonly positions: Array<number> = []

  constructor(readonly material: Material, public order = 0) {}

  /** Join two courses. Keeping the vertices separate across courses gives the molding its sharp arrises. */
  band(a: Array<Vec3>, b: Array<Vec3>, smooth = false) {
    const base = this.positions.length / 3
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      const p = this.positions.length / 3
      const q = smooth ? base + 2 * j : p + 2
      this.positions.push(a[i][0], a[i][1], a[i][2], b[i][0], b[i][1], b[i][2])
      if (!smooth) {
        this.positions.push(a[j][0], a[j][1], a[j][2], b[j][0], b[j][1], b[j][2])
      }
      this.indices.push(p, q, q + 1, p, q + 1, p + 1)
    }
  }

  /** A cap to a convex, counterclockwise ring. */
  cap(contour: Array<Vec3>) {
    const base = this.positions.length / 3
    for (const point of contour) {
      this.positions.push(...point)
    }
    for (let i = 2; i < contour.length; i++) {
      this.indices.push(base, base + i - 1, base + i)
    }
  }

  /** A flat field, optionally cut to take inlay in exactly the same plane. */
  field(contour: Array<Point>, z: number, place = front, holes: Array<Array<Point>> = [], reverse = false) {
    const base = this.positions.length / 3
    const vertices = (path: Array<Point>) => path.map(([x, y]) => {
      this.positions.push(...place(x, y, z))
      return new Vector2(x, y)
    })
    for (const [a, b, c] of ShapeUtils.triangulateShape(vertices(contour), holes.map(vertices))) {
      this.indices.push(base + a, base + (reverse ? c : b), base + (reverse ? b : c))
    }
  }

  geometry() {
    const geometry = new BufferGeometry
    const positions = new Float32Array(this.positions.length)
    for (let i = 0; i < positions.length; i++) {
      positions[i] = this.positions[i] / 1000
    }
    geometry.setAttribute('position', new BufferAttribute(positions, 3))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    return geometry
  }

  /** Beveled convex board or panel. The back is always hidden. */
  panel(path: Outline, back: number, face: number, bevel: number, place = front) {
    const edge = bevel ? [[0, back], [0, face - bevel], [bevel, face]] as const : [[0, back], [0, face]] as const
    profile(path, place, edge.map(([d, z]) => [this, d, z]))
    this.cap(path(bevel).map(([x, y]) => place(x, y, face)))
  }

  /** Join two open curves, which may share their first or last point. */
  strip(a: Array<Vec3>, b: Array<Vec3>) {
    let p = 0
    let q = 0
    for (const [i, element] of a.entries()) {
      const u = this.positions.length / 3
      this.positions.push(...element)
      const v = element === b[i] ? u : u + 1
      if (u !== v) {
        this.positions.push(...b[i])
      }
      if (i > 0) {
        if (p !== q) {
          this.indices.push(p, u, q)
        }
        if (u !== v) {
          this.indices.push(q, u, v)
        }
      }
      p = u
      q = v
    }
  }
}
