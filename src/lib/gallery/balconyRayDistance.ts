import type {FloorPolygon} from './floorPolygons.ts'
import type {Vec3} from './types.ts'

/** A rectangular deck around a convex well, with an open or closed polyline along the guard. */
type Balcony = {
  bounds: FloorPolygon
  floorY: number
  guard: {height: number}
  rail: ReadonlyArray<readonly [number, number]>
  soffitY: number
  well: FloorPolygon
}

/** How far along the ray, in multiples of its direction, it first meets the deck’s slab from any side or its guard, or undefined if it never does. */
export default function balconyRayDistance(deck: Balcony, origin: Vec3, direction: Vec3) {
  const slab = slabRayDistance(deck, origin, direction)
  const guard = guardRayDistance(deck, origin, direction)
  return slab === undefined || guard !== undefined && guard < slab ? guard : slab
}

/** How far along the ray, in multiples of its direction, it first meets the guard as a solid screen up to its handrail, or undefined if it never does. */
function guardRayDistance({floorY, guard, rail: line}: Balcony, [ox, oy, oz]: Vec3, [dx, dy, dz]: Vec3) {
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
    if (t >= 0 && along >= 0 && along <= 1 && y >= floorY && y <= floorY + guard.height && (nearest === undefined || t < nearest)) {
      nearest = t
    }
  }
  return nearest
}
/** How far along the ray, in multiples of its direction, it first meets the deck’s slab from any side, or undefined if it never does. */
function slabRayDistance(deck: Balcony, origin: Vec3, direction: Vec3) {
  const {floorY, soffitY} = deck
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
  const bounds = polygonSpan(deck.bounds, origin, direction)
  if (!bounds) {
    return
  }
  from = Math.max(from, bounds[0])
  to = Math.min(to, bounds[1])
  if (from > to) {
    return
  }
  const well = polygonSpan(deck.well, origin, direction)
  // Starting out over the well, the ray meets the deck where it leaves the well.
  const start = well && from >= well[0] && from <= well[1] ? well[1] : from
  return start <= to ? start : undefined
}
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
