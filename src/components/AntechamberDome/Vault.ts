import type {Brush, Point} from './drawing.ts'
import type {Node} from 'three/webgpu'

import {BufferGeometry, Float32BufferAttribute, Vector3} from 'three/webgpu'

import dome from '#src/lib/gallery/antechamberDome.ts'

import {turn} from './drawing.ts'

export type Design = {
  blade?: (ctx: Brush) => void
  build: (vault: Vault) => void
  ceiling: (ctx: Brush) => void
  /** azimuthal offset in meters and depth below the sphere */
  form?: (x: number, y: number) => Point
  glass: (ctx: Brush, index: number) => void
  gloss: number
  /** Map a square of side two to each pane. The address in the glass atlas starts at zero. */
  lights: number
  relief?: () => Node<'float'>
  /** Chords per bay, shared by every row from spring to oculus and by one side of each window. */
  steps: number
  title: string
  vault: (ctx: Brush) => void
}

export const span = 24
export const height = 4.2
/** elevation above which the crown is open, under the cupola, in radians */
const crown = 63 * turn / 360
export const oculus = dome.radius * Math.cos(crown)
export const rise = dome.radius * Math.sin(crown)
export const paper = 6.5
export const corner = 4.45
export const cornerScale = 0.6
export const bladeCenter = 8
export const bladeHeight = 1.7
export const margin = 0.1
export const glassColumns = 6
/** Leave a gutter between panes for the lower mip levels. */
export const paneScale = 0.48
export const mural = (x: number, y: number): Point => [x / span, (y + margin) / paper]
export const polar = (angle: number, r: number, y: number) => new Vector3(Math.sin(angle) * r, y, Math.cos(angle) * r)

type Sample = {
  normal?: Vector3
  p: Vector3
  uv?: Point
}

type Window = {
  casing: ReadonlyArray<Point>
  /** center and scales of the reveal */
  center: number
  end: number
  first?: number
  offset?: number
  /** mapping from pane coordinates to unrolled meters, relative to the center of the bay */
  opening: (u: number, v: number) => Point
  radii: Point
  /** rows in the surrounding fabric */
  rows: number
  start: number
}

/** Trace the bottom, right, top and left of a square counterclockwise. */
function edge(t: number): Point {
  if (t <= 1) {
    return [t * 2 - 1, -1]
  }
  if (t <= 2) {
    return [1, t * 2 - 3]
  }
  return t <= 3 ? [5 - t * 2, 1] : [-1, 7 - t * 2]
}
/** A set of parametric patches sharing a finish. Normals are analytic on the sphere and averaged across the bends of a molding, including the seam of a closed circuit. */
class Patches {
  private readonly index: Array<number> = []
  private readonly normals = new Map<number, Vector3>
  private readonly positions: Array<number> = []
  private readonly seams: Array<Point> = []
  private readonly uv: Array<number> = []

  finish() {
    const geometry = new BufferGeometry
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geometry.setIndex(this.index)
    geometry.computeVertexNormals()
    const normals = geometry.getAttribute('normal')
    for (const [a, b] of this.seams) {
      const normal = new Vector3
      const end = new Vector3
      normal.fromBufferAttribute(normals, a).add(end.fromBufferAttribute(normals, b)).normalize()
      normals.setXYZ(a, normal.x, normal.y, normal.z)
      normals.setXYZ(b, normal.x, normal.y, normal.z)
    }
    for (const [k, normal] of this.normals) {
      normals.setXYZ(k, normal.x, normal.y, normal.z)
    }
    return geometry
  }

  grid(across: number, up: number, sample: (column: number, row: number) => Sample, mode?: 'closed' | 'disc') {
    for (let j = 0; j <= up; j++) {
      const start = this.positions.length / 3
      for (let i = 0; i <= across; i++) {
        const {p, uv = [0, 0], normal} = sample(i, j)
        this.positions.push(...p)
        this.uv.push(...uv)
        const k = start + i
        if (normal) {
          this.normals.set(k, normal)
        }
        if (!i || !j) {
          continue
        }
        const below = k - across - 1
        // Split a disc along its radii, never across a corner where the map from a square is nearly singular.
        if (mode === 'disc' && (i - across / 2 - 0.5) * (j - up / 2 - 0.5) < 0) {
          this.index.push(below - 1, below, k - 1, k - 1, below, k)
        } else {
          this.index.push(below - 1, below, k, below - 1, k, k - 1)
        }
      }
      if (mode === 'closed') {
        this.seams.push([start, start + across])
      }
    }
  }

  /** A section traced from the outside in, or from the foot up. A last point on the axis closes it with a fan instead of collapsed quads. */
  turn(profile: ReadonlyArray<Point>, sides = 144) {
    const [radius, y] = profile.at(-1)!
    const rows = profile.length - (radius ? 1 : 2)
    this.grid(sides, rows, (i, j) => ({p: polar(-turn * i / sides, ...profile[j])}), 'closed')
    if (radius) {
      return
    }
    const k = this.positions.length / 3
    this.positions.push(0, y, 0)
    this.uv.push(0, 0)
    for (let i = k - sides - 1; i < k - 1; i++) {
      this.index.push(i, i + 1, k)
    }
  }
}

/** All lengths from the spring line. Unrolled, the vault measures 24 by 4.2, so the twelve bays measure two across. The last two meters of paper hold the corner painting and the crown. */
export default class Vault {
  readonly brass = new Patches
  readonly panes = new Patches
  readonly plaster = new Patches

  constructor(readonly design: Design) {}

  /** The bare stretches above and below the windows. */
  band(start: number, end: number, rows: number) {
    const sides = 12 * this.design.steps
    this.plaster.grid(sides, rows, (i, j) => this.surface(i / sides * span, start + j / rows * (end - start)))
  }

  /** Exact starts on the same polygon as the plaster. All of the raised work projects into the room. */
  collar(profile: ReadonlyArray<Point>) {
    this.brass.turn([[oculus, rise], ...profile], 12 * this.design.steps)
  }

  /** Address the unpadded part of one pane of the stained-glass sheet. */
  glassUV(index: number, x: number, y: number): Point {
    const rows = Math.ceil(this.design.lights / glassColumns)
    return [(index % glassColumns + 0.5 + x * paneScale) / glassColumns, (Math.floor(index / glassColumns) + 0.5 + y * paneScale) / rows]
  }

  point(x: number, y: number, inset = 0) {
    const [twist, depth] = this.design.form?.(x, y) ?? [0, 0]
    const r = dome.radius - Math.max(0, inset + depth)
    const elevation = y / height * crown
    return polar((1 - x - twist) * turn / span, Math.cos(elevation) * r, Math.sin(elevation) * r)
  }

  /** The slab abuts the shell on the same polygon. Each corner takes a fourth of the circle. */
  slab(size: readonly [number, number]) {
    const sides = 3 * this.design.steps
    const diagonal = Math.hypot(...size) / 2
    for (let q = 0; q < 4; q++) {
      const angle = turn * (1 - 2 * q) / 8
      const inner = (i: number) => polar(angle + turn * (0.5 - i / sides) / 4, dome.radius, 0)
      const outer = (i: number) => {
        const p = inner(i)
        return p.multiplyScalar(0.5 / Math.max(Math.abs(p.x / size[0]), Math.abs(p.z / size[1])))
      }
      const down = polar(angle, 1, 0)
      const across = polar(angle - Math.PI / 2, 1, 0)
      // Give the narrow edges their own normals, not those of the faces on either side.
      for (const top of [true, false]) {
        this.plaster.grid(sides, 1, (i, j) => {
          const p = Boolean(j) === top ? outer(i) : inner(i)
          const radial = p.dot(down)
          const lateral = p.dot(across)
          p.y = top ? 0 : -0.18
          return {
            p,
            normal: new Vector3(0, top ? 1 : -1, 0),
            uv: mural(3 + lateral, corner + cornerScale * (diagonal - radial)),
          }
        })
      }
      for (const half of [0, 1]) {
        this.plaster.grid(sides / 2, 1, (i, j) => {
          const p = outer(half * sides / 2 + i)
          p.y = j ? -0.18 : 0
          return {p}
        })
      }
      this.plaster.grid(sides, 1, (i, j) => {
        const p = inner(i)
        const normal = p.clone().normalize().negate()
        p.y = j ? 0 : -0.18
        return {
          p,
          normal,
          uv: mural(i / sides * 6 + q * 6 - 5, 0.08),
        }
      })
    }
  }

  spring(profile: ReadonlyArray<Point>) {
    this.brass.turn([...profile, [dome.radius, 0]], 12 * this.design.steps)
  }

  /** The panes and their reveals meet on precisely the edges left out of the shell. No shader discards, not even in the sunlight pass. */
  windows({opening, center, radii, casing, rows, start, end, offset = 0, first = 0}: Window) {
    const sides = this.design.steps
    for (let slot = 0; slot < 12; slot++) {
      const mid = 1 + 2 * slot + offset
      const rim = (i: number) => opening(...edge(i / sides))
      this.plaster.grid(4 * sides, rows, (i, j) => {
        const [u, v] = edge(i / sides)
        const [x, y] = rim(i)
        const t = 1 - j / rows
        return this.surface(mid + x + t * (u - x), y + t * (start + (end - start) * (v + 1) / 2 - y))
      })
      this.brass.grid(4 * sides, casing.length + 1, (i, j) => {
        const [x, y] = rim(i)
        const [scale, relief] = casing[j - 1] ?? [1, 0]
        return {p: this.point(mid + x * scale, center + (y - center) * scale, relief)}
      }, 'closed')
      const number = first + slot
      this.panes.grid(sides, sides, (i, j) => {
        const [x, y] = opening(i / sides * 2 - 1, j / sides * 2 - 1)
        return {
          p: this.point(mid + x, y),
          uv: this.glassUV(number, x / radii[0], (y - center) / radii[1]),
        }
      }, 'disc')
    }
  }

  private surface(x: number, y: number): Sample {
    const p = this.point(x, y)
    const normal = p.clone().normalize().negate()
    if (this.design.form) {
      // Do not extrapolate a fractional power below the springing when taking the tangent.
      const along = this.point(x + 0.001, y).sub(this.point(x - 0.001, y))
      const up = this.point(x, Math.min(height, y + 0.001)).sub(this.point(x, Math.max(0, y - 0.001)))
      normal.crossVectors(along, up).normalize()
    }
    return {
      p,
      normal,
      uv: mural(x, y),
    }
  }
}
