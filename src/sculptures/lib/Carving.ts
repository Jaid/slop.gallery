import type {Section} from './sections.ts'
import type Solid from './Solid.ts'
import type {Vector3} from 'three/webgpu'

import {middle, samples} from './sections.ts'

export type CarvedPart = {
  /** the angle between two faces in degrees from which on their edge stays sharp */
  crease: number
  indices: Array<number>
  points: Array<Vector3>
}
export type CarvedHull = {
  points: Array<Vector3>
  /** the form it belongs to, if only what lies in that is stone */
  skin?: Solid
  /** the stone this piece stands for, in m³ */
  volume: number
}

/** the volume of the tetrahedron between a face and a point, negative if the face turns toward it */
const tetrahedron = (a: Vector3, b: Vector3, c: Vector3, {x, y, z}: Vector3) => {
  const ax = a.x - x
  const ay = a.y - y
  const az = a.z - z
  const bx = b.x - x
  const by = b.y - y
  const bz = b.z - z
  return ((ay * bz - az * by) * (c.x - x) + (az * bx - ax * bz) * (c.y - y) + (ax * by - ay * bx) * (c.z - z)) / 6
}
/** how much stone a closed form holds, negative if its faces turn inward */
export const enclosedVolume = (points: ReadonlyArray<Vector3>, indices: ReadonlyArray<number>) => {
  let volume = 0
  for (let i = 0; i < indices.length; i += 3) {
    volume += tetrahedron(points[indices[i]], points[indices[i + 1]], points[indices[i + 2]], points[0])
  }
  return volume
}
/** the station of a section that lies next to number `k` of `count` on its neighbor, which may have more of them */
const station = (k: number, section: Section, count: number) => Math.floor(k * section.length / count) % section.length

export type Weave = {
  /** Divides every quad along its shorter diagonal, for sections that slide along each other. */
  sheared?: boolean
  /** The second half of a loop runs back behind the first one, and both sides are divided along the same diagonals, or the two sides of a thin sheet would cut through each other where it is twisted. */
  twofold?: boolean
}

/** the faces between consecutive sections */
const stitch = (rows: Array<Section>, periodic: boolean, {sheared = false, twofold = false}: Weave = {}) => {
  const points = rows.flat()
  const indices: Array<number> = []
  let offset = 0
  for (let i = 0; i < (periodic ? rows.length : rows.length - 1); i++) {
    const a = rows[i]
    const b = rows[(i + 1) % rows.length]
    const end = (offset + a.length) % points.length
    const count = Math.max(a.length, b.length)
    for (let k = 0; k < count; k++) {
      const l = station(k, a, count)
      const m = station(k + 1, a, count)
      const r = station(k, b, count)
      const s = station(k + 1, b, count)
      if (twofold && k >= count / 2 || sheared && a[m].distanceToSquared(b[r]) < a[l].distanceToSquared(b[s])) {
        if (l !== m) {
          indices.push(offset + l, offset + m, end + r)
        }
        if (r !== s) {
          indices.push(offset + m, end + s, end + r)
        }
        continue
      }
      if (l !== m) {
        indices.push(offset + l, offset + m, end + s)
      }
      if (r !== s) {
        indices.push(offset + l, end + s, end + r)
      }
    }
    offset = end
  }
  return {
    indices,
    points,
  }
}

/** the sections of a form, with `detail` times as many of them and of their stations as it needs in realtime */
export type SectionBuilder = (detail: number) => Array<Section>

/**
 * Collects the closed forms a sculpture is carved from, which may run into each other, together with the convex pieces that thrown things bounce off. `CarvedMesh` joins them.
 *
 * More `detail`, a whole number and a power of 2 if there is a `Cage`, only refines what is drawn. The colliders always come from the sections at a detail of 1.
 */
export default class Carving {
  readonly hulls: Array<CarvedHull> = []
  readonly parts: Array<CarvedPart> = []

  constructor(readonly detail = 1) {}

  /** Adds a convex piece for thrown things to bounce off. Without a volume, there is nothing but stone within it, whichever forms that belongs to. */
  collider(points: Array<Vector3>, volume = Infinity) {
    this.hulls.push({
      points,
      volume,
    })
  }

  /** Lofts a form whose first span is a broad flat sole, parted into eight sectors that touch the socket independently. Its rings have a multiple of eight stations. */
  foot(build: SectionBuilder, cuts: Array<number>) {
    const index = this.hulls.length
    this.loft(build, cuts)
    const [{volume}] = this.hulls.splice(index, 1)
    const rows = build(1)
    for (let i = 0; i < 8; i++) {
      this.collider(rows.slice(0, cuts[0] + 1).flatMap(row => {
        if (row.length === 1) {
          return row
        }
        const span = row.length / 8
        return [middle(row), ...samples(span + 1, k => row[(i * span + k) % row.length])]
      }), volume / 8)
    }
  }

  /** Stitches the sections in sequence. `cuts` are the sections that part its colliders, so they follow a bent form instead of spanning its bow. */
  loft(build: SectionBuilder, cuts: Array<number> = [], periodic = false, crease?: number, weave?: Weave) {
    const rows = build(1)
    const coarse = stitch(rows, periodic, weave)
    const volume = Math.abs(enclosedVolume(coarse.points, coarse.indices))
    const {indices, points} = this.detail === 1 ? coarse : stitch(build(this.detail), periodic, weave)
    this.part(points, indices, crease)
    const spans: Array<CarvedHull> = []
    let start = 0
    let weight = 0
    const count = periodic ? rows.length : rows.length - 1
    for (let i = 0; i < count; i++) {
      const a = rows[i]
      const b = rows[(i + 1) % rows.length]
      const centerA = middle(a)
      const centerB = middle(b)
      const stations = Math.max(a.length, b.length)
      for (let k = 0; k < stations; k++) {
        const l = station(k, a, stations)
        const m = station(k + 1, a, stations)
        const r = station(k, b, stations)
        const s = station(k + 1, b, stations)
        // Split the wedge between corresponding sectors into three tetrahedra.
        weight += Math.abs(tetrahedron(a[l], a[m], b[s], centerA)) + Math.abs(tetrahedron(a[l], b[s], b[r], centerA)) + Math.abs(tetrahedron(b[r], b[s], centerB, centerA))
      }
      if (!(cuts.includes(i + 1) || i + 1 === count)) {
        continue
      }
      spans.push({
        points: [...rows.slice(start, i + 1).flat(), ...b],
        volume: weight,
      })
      start = i + 1
      weight = 0
    }
    const total = spans.reduce((sum, span) => sum + span.volume, 0)
    for (const span of spans) {
      this.collider(span.points, volume * span.volume / total)
    }
  }

  /** adds a closed form, whichever way its faces wind */
  part(points: Array<Vector3>, indices: Array<number>, crease = 67) {
    if (enclosedVolume(points, indices) < 0) {
      indices.reverse()
    }
    this.parts.push({
      points,
      indices,
      crease,
    })
  }

  /** The convex piece between two sheets of a skin, whose rows and stations lie opposite each other. */
  slab(one: Array<Section>, other: Array<Section>) {
    let volume = 0
    for (let i = 1; i < one.length; i++) {
      for (let k = 1; k < one[i].length; k++) {
        const [a, b, c, d] = [one[i - 1][k - 1], one[i - 1][k], one[i][k], one[i][k - 1]]
        const area = c.clone().sub(a).cross(d.clone().sub(b)).length() / 2
        volume += area * (a.distanceTo(other[i - 1][k - 1]) + c.distanceTo(other[i][k])) / 2
      }
    }
    this.collider([...one.flat(), ...other.flat()], volume)
  }

  /** Makes a single collider of everything that is added meanwhile, for small forms with hardly any air between them. */
  unite(add: () => void) {
    const index = this.hulls.length
    add()
    const added = this.hulls.splice(index)
    this.collider(added.flatMap(({points}) => points), added.reduce((sum, {volume}) => sum + volume, 0))
  }

  /** Stitches sections that are already as fine as they should be, without a collider. `lid` closes the first loop, which it needs unless its stations meet in pairs or the form is `periodic`, a ring whose last section leads back to the first. */
  weave(rows: Array<Section>, {crease, lid = false, periodic = false, ...weave}: Weave & {
    crease?: number
    lid?: boolean
    periodic?: boolean
  } = {}) {
    const {indices, points} = stitch(rows, periodic, weave)
    if (lid) {
      for (let k = 1; k < rows[0].length - 1; k++) {
        indices.push(0, k + 1, k)
      }
    }
    this.part(points, indices, crease)
  }
}
