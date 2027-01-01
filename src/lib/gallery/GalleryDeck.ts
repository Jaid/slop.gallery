import type {FloorPolygon} from './floorPolygons.ts'
import type {Vec3} from './types.ts'

import {insidePolygon} from './floorPolygons.ts'

/** a rectangle along x and z, from its north-west corner to its south-east one */
export type DeckBounds = {
  max: Point
  min: Point
}
export type GalleryDeckOptions = {
  /** the deck out to the center lines of the walls round it */
  bounds: DeckBounds
  floorY: number
  guard: {
    /** how high the handrail stands over the deck */
    height: number
    /** the line its rails run along in plan, closed by repeating its first point */
    line: ReadonlyArray<Point>
  }
  /** the slab under the deck where it reaches past the walls on it, like a ceiling over a wider room below; the deck’s own bounds by default */
  slab?: DeckBounds
  soffitY: number
  /** the convex open well the deck surrounds or borders on */
  well: FloorPolygon
}
type Point = readonly [x: number, z: number]

/** The parameter range along a ray, in multiples of its direction, over which its plan coordinates stay within the convex polygon, or undefined if it misses. */
function polygonSpan(polygon: FloorPolygon, [ox, , oz]: Vec3, [dx, , dz]: Vec3) {
  let enter = Number.NEGATIVE_INFINITY
  let leave = Number.POSITIVE_INFINITY
  const area = polygon.reduce((sum, [x, z], index) => {
    const [nx, nz] = polygon[(index + 1) % polygon.length]
    return sum + x * nz - nx * z
  }, 0)
  for (const [index, [ax, az]] of polygon.entries()) {
    const [bx, bz] = polygon[(index + 1) % polygon.length]
    // outward normal of the edge, whichever way the polygon winds
    const nx = Math.sign(area) * (bz - az)
    const nz = -Math.sign(area) * (bx - ax)
    const along = nx * dx + nz * dz
    const offset = nx * (ox - ax) + nz * (oz - az)
    if (Math.abs(along) < 1e-12) {
      if (offset > 0) {
        return
      }
      continue
    }
    const t = -offset / along
    if (along < 0) {
      enter = Math.max(enter, t)
    } else {
      leave = Math.min(leave, t)
    }
  }
  return enter <= leave ? [enter, leave] as const : undefined
}

/** A level deck of an upper story round an open well, with a guard along the well’s edge: where visitors stand on it and where it stops what is aimed across it. In museum meters. */
export default class GalleryDeck {
  readonly bounds: DeckBounds
  readonly floorY: number
  readonly guard: GalleryDeckOptions['guard']
  readonly slab: DeckBounds
  readonly soffitY: number
  readonly well: FloorPolygon

  constructor({bounds, floorY, guard, slab = bounds, soffitY, well}: GalleryDeckOptions) {
    this.bounds = bounds
    this.floorY = floorY
    this.guard = guard
    this.slab = slab
    this.soffitY = soffitY
    this.well = well
  }

  /** Whether the point lies on the deck in plan, its edge counting as part of the well. */
  covers(x: number, z: number) {
    const {bounds: {min, max}, well} = this
    return x >= min[0] && x <= max[0] && z >= min[1] && z <= max[1] && !insidePolygon(well, x, z)
  }

  /** The deck’s height for a position on it or in its slab. Even just below its soffit, visitors and loose works are on the story below. */
  floorAt(x: number, y: number, z: number) {
    return y >= this.soffitY && this.covers(x, z) ? this.floorY : undefined
  }

  /** How far along the ray, in multiples of its direction, it first meets the slab from any side or the guard, or undefined if it never does. Aim from the story below never gets past them to the walls above. */
  rayDistance(origin: Vec3, direction: Vec3) {
    const slab = this.slabDistance(origin, direction)
    const guard = this.guardDistance(origin, direction)
    return slab === undefined || guard !== undefined && guard < slab ? guard : slab
  }

  /** How far along the ray, in multiples of its direction, it first meets the guard as a solid screen up to its handrail, or undefined if it never does. */
  private guardDistance([ox, oy, oz]: Vec3, [dx, dy, dz]: Vec3) {
    const {floorY, guard: {height, line}} = this
    let nearest: number | undefined
    for (const [index, [ax, az]] of line.slice(1).entries()) {
      const [px, pz] = line[index]
      const [ex, ez] = [ax - px, az - pz]
      // where the ray crosses the screen’s vertical plane, and how far along the screen that is
      const across = ex * dz - ez * dx
      if (Math.abs(across) < 1e-12) {
        continue
      }
      const t = (ex * (oz - pz) - ez * (ox - px)) / -across
      const along = ((ox + dx * t - px) * ex + (oz + dz * t - pz) * ez) / (ex * ex + ez * ez)
      const y = oy + dy * t
      if (t >= 0 && along >= 0 && along <= 1 && y >= floorY && y <= floorY + height && (nearest === undefined || t < nearest)) {
        nearest = t
      }
    }
    return nearest
  }

  /** How far along the ray, in multiples of its direction, it first meets the slab from any side, or undefined if it never does. */
  private slabDistance(origin: Vec3, direction: Vec3) {
    const {floorY, slab: {min, max}, soffitY, well} = this
    const [, oy] = origin
    const [, dy] = direction
    let from = 0
    let to = Number.POSITIVE_INFINITY
    if (Math.abs(dy) < 1e-12) {
      if (oy < soffitY || oy > floorY) {
        return
      }
    } else {
      const [a, b] = [(soffitY - oy) / dy, (floorY - oy) / dy].toSorted((p, q) => p - q)
      from = Math.max(from, a)
      to = Math.min(to, b)
    }
    const bounds = polygonSpan([min, [max[0], min[1]], max, [min[0], max[1]]], origin, direction)
    if (!bounds) {
      return
    }
    from = Math.max(from, bounds[0])
    to = Math.min(to, bounds[1])
    if (from > to) {
      return
    }
    const opening = polygonSpan(well, origin, direction)
    // Starting out over the well, the ray meets the slab where it leaves the well.
    const start = opening && from >= opening[0] && from <= opening[1] ? opening[1] : from
    return start <= to ? start : undefined
  }
}
