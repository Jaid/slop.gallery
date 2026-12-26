import type {CookieSpot} from '../lib/cookies/cookies.ts'
import type {CookieDesign} from '../lib/cookies/designs.ts'
import type {PlanePoint} from '../lib/ornaments.ts'

import {clamp} from 'math'

import {assorted, wayRound} from '../lib/cookies/cookies.ts'
import {cutters, simplified} from '../lib/cookies/cutters.ts'
import scatter from '../lib/scatter.ts'

/** where on a pan cookies may lie */
export type PanFloor = {
  /** half the width and height of the picture in its middle */
  half: PlanePoint
  /** how high it lies */
  height: number
  /** how far out past the picture they may start and must end */
  inner: number
  outer: number
  /** how round the corners are where they must end */
  round: number
}
export type DryingOptions = {
  /** how many triangles the cookies may take together, those of a design by `cost`: on a large pan, where fewer fit into that than onto it, they lie further apart */
  allowance: number
  cost: (design: number) => number
  /** how much room they leave each other at least */
  gap: number
  /** how long they are at most, in meters */
  size: number
}

/** a cookie on the pan, its outline as x and y in turn */
type Laid = {
  outline: Float64Array
  reach: number
  spot: CookieSpot
}

/** The square of how far the point (x, y) lies from a line between two others. */
const offLine = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax
  const dy = by - ay
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
  return (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2
}
/** On which side of the line through two others a point lies, by the sign. */
const side = (ax: number, ay: number, bx: number, by: number, x: number, y: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax)
/** Lays cookies side by side round the picture for their icing to dry, as somebody fills a pan by eye: hardly any of them straight, none touching the next. */
export default function drying(designs: ReadonlyArray<CookieDesign>, floor: PanFloor, {allowance, cost, gap, size}: DryingOptions): Array<CookieSpot> {
  const {half: [x, y], height, inner, outer, round} = floor
  const [middle, turn] = [(inner + outer) / 2, 0.045]
  const total = 4 * (x + y + 2 * (middle - turn)) + Math.PI * 2 * turn
  const nominal = Math.max(4, Math.min(Math.ceil(total / (0.72 * size + gap)), Math.ceil(allowance / Math.min(...designs.map((_, design) => cost(design))))))
  const order = assorted(designs, wayRound(x, y, middle, turn, nominal).map(({position}) => position), 9)
  /** the cookies as they are turned, one unit long */
  const turned = order.map((design, seed) => {
    const angle = (scatter(seed, 13) - 0.5) * 0.95
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    const shape = simplified(cutters[designs[design].cutter], 0.04).map(([u, v]): PlanePoint => [u * cos - v * sin, u * sin + v * cos])
    return {
      angle,
      design,
      reach: Math.max(...shape.map(([u, v]) => Math.hypot(u, v))),
      shape,
    }
  })
  /** The cookie where it lies `along` meters round the way, moved in from the wall and off the picture. */
  const lay = (seed: number, along: number): Laid => {
    const [{out: [ox, oy], position: [px, py]}] = wayRound(x, y, middle, turn, 1, along / total % 1)
    const {angle, design, reach, shape} = turned[seed]
    let nearest = Infinity
    let furthest = -Infinity
    for (const [u, v] of shape) {
      const across = u * ox + v * oy
      nearest = Math.min(nearest, across)
      furthest = Math.max(furthest, across)
    }
    const own = Math.min(size, (outer - inner - 0.002) / (furthest - nearest))
    const aside = (scatter(seed, 11) - 0.5) * 0.03
    let cx = px + ox * aside
    let cy = py + oy * aside
    for (let i = 0; i < 6; i++) {
      let worst = 1e-5
      let wx = 0
      let wy = 0
      for (const [u, v] of shape) {
        const qx = cx + u * own
        const qy = cy + v * own
        const ux = Math.abs(qx) - x
        const uy = Math.abs(qy) - y
        const ex = Math.max(ux - outer + round, 0)
        const ey = Math.max(uy - outer + round, 0)
        const beyond = Math.hypot(ex, ey) - round
        if (beyond > worst) {
          worst = beyond
          wx = -Math.sign(qx) * ex / (beyond + round)
          wy = -Math.sign(qy) * ey / (beyond + round)
        }
        const over = inner - Math.max(ux, uy)
        if (!(over > worst)) {
          continue
        }
        worst = over
        wx = ux > uy ? Math.sign(qx) : 0
        wy = ux > uy ? 0 : Math.sign(qy)
      }
      if (!wx && !wy) {
        break
      }
      cx += wx * worst
      cy += wy * worst
    }
    const outline = new Float64Array(shape.length * 2)
    for (const [i, [u, v]] of shape.entries()) {
      outline[i * 2] = cx + u * own
      outline[i * 2 + 1] = cy + v * own
    }
    return {
      outline,
      reach: own * reach,
      spot: {
        angle,
        design,
        position: [cx, cy, height],
        seed,
        size: own,
      },
    }
  }
  /** Lays them one after another, `apart` meters from each other, up to `most` of them, as long as there is room and `allowance` left, and tells how far round the first one would clear the last. `steps` are how far each came to lie from the one before when there was a little less room between them. */
  const fill = (apart: number, most: number, steps: ReadonlyArray<number> = []) => {
    const laid = [lay(0, 0)]
    const places = [0]
    const next = (seed: number) => {
      let along = places.at(-1)! + (steps[places.length - 1] ?? 0.42 * size)
      for (let i = 0; i < 40; i++) {
        const cookie = lay(seed, along)
        const free = Math.min(...laid.slice(-2).map(before => room(before, cookie, apart)))
        if (free >= apart - 1e-5) {
          break
        }
        along += Math.max(0.0012, apart - free)
      }
      return along
    }
    let left = allowance - cost(order[0])
    while (laid.length < most) {
      const along = next(laid.length)
      left -= cost(order[laid.length])
      if (left < 0 || along > total - 0.3 * size) {
        break
      }
      laid.push(lay(laid.length, along))
      places.push(along)
    }
    places.push(next(0))
    return {
      end: places.at(-1)!,
      spots: laid.map(({spot}) => spot),
      steps: places.slice(1).map((along, i) => along - places[i]),
    }
  }
  let filled = fill(gap, nominal)
  // Whoever leaves the first one no room goes.
  while (filled.end > total && filled.spots.length > 3) {
    filled = fill(gap, filled.spots.length - 1)
  }
  const count = filled.spots.length
  // What room is left goes between them. A cookie that comes to lie round a corner by that needs more or less of it than before, so it takes a few tries.
  let apart = gap
  for (let i = 0; i < 6; i++) {
    let wider = (total - filled.end) / count
    // Round a corner, one may need a little less room than before.
    const steps = filled.steps.map(step => step + 0.5 * wider - 0.004)
    let trial = fill(apart + wider, count, steps)
    while (wider > 0.001 && (trial.spots.length < count || trial.end > total)) {
      wider *= 0.6
      trial = fill(apart + wider, count, filled.steps.map(step => step - 0.004))
    }
    if (wider <= 0.001) {
      break
    }
    apart += wider
    filled = trial
  }
  return filled.spots
}

/** The sides of a cookie’s outline that lie within `enough` of another cookie, the ends of each in turn. */
function facing({outline}: Laid, {reach, spot: {position: [x, y]}}: Laid, enough: number) {
  const far = (reach + enough) ** 2
  const near: Array<number> = []
  let ax = outline.at(-2)!
  let ay = outline.at(-1)!
  for (let i = 0; i < outline.length; i += 2) {
    const bx = outline[i]
    const by = outline[i + 1]
    if (offLine(x, y, ax, ay, bx, by) < far) {
      near.push(ax, ay, bx, by)
    }
    ax = bx
    ay = by
  }
  return near
}
/** How much room two cookies leave each other, nought where they touch, exact only if it is less than `enough`. */
function room(a: Laid, b: Laid, enough: number) {
  const between = Math.hypot(a.spot.position[0] - b.spot.position[0], a.spot.position[1] - b.spot.position[1])
  const least = between - a.reach - b.reach
  if (least > enough) {
    return least
  }
  if (between < 0.3 * (a.reach + b.reach)) {
    return 0
  }
  let nearest = enough ** 2
  const [own, other] = [facing(a, b, enough), facing(b, a, enough)]
  for (let i = 0; i < own.length; i += 4) {
    const [px, py, qx, qy] = [own[i], own[i + 1], own[i + 2], own[i + 3]]
    for (let j = 0; j < other.length; j += 4) {
      const rx = other[j]
      const ry = other[j + 1]
      const sx = other[j + 2]
      const sy = other[j + 3]
      // Two sides further apart than what was found already, along either axis, can’t be nearer.
      const apartX = Math.max(Math.min(px, qx) - Math.max(rx, sx), Math.min(rx, sx) - Math.max(px, qx))
      const apartY = Math.max(Math.min(py, qy) - Math.max(ry, sy), Math.min(ry, sy) - Math.max(py, qy))
      if (apartX > 0 && apartX ** 2 > nearest || apartY > 0 && apartY ** 2 > nearest) {
        continue
      }
      if (side(px, py, qx, qy, rx, ry) * side(px, py, qx, qy, sx, sy) < 0 && side(rx, ry, sx, sy, px, py) * side(rx, ry, sx, sy, qx, qy) < 0) {
        return 0
      }
      nearest = Math.min(nearest, offLine(px, py, rx, ry, sx, sy), offLine(rx, ry, px, py, qx, qy), offLine(qx, qy, rx, ry, sx, sy), offLine(sx, sy, px, py, qx, qy))
    }
  }
  return Math.sqrt(nearest)
}
