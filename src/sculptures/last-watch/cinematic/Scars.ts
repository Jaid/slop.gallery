import type {Relief} from '../../lib/Cage.ts'
import type {Vector3} from 'three/webgpu'

import {clamp} from 'math'

import {v} from '../../lib/sections.ts'

const {exp, hypot, max, min, sin} = Math

type Spot = readonly [x: number, y: number]
/** A tear in the skin, drawn onto a plane in front of it: along the scar and across, from its middle. */
type Tear = {
  /** how far it bows out sideways halfway */
  bow: number
  from: Spot
  /** half as wide as it gapes at most */
  half: number
  /** Whether it starts at another one, where it gapes the most. Otherwise it runs out into a point at both ends. */
  isBranch?: boolean
  /** where threads of skin still hold it together, in shares of its length */
  threads?: ReadonlyArray<number>
  to: Spot
}
const branch = (from: Spot, to: Spot, half: number, bow: number): Tear => ({
  bow,
  from,
  half,
  isBranch: true,
  to,
})
/** Two gashes side by side, whose edges have torn further. */
const tears: ReadonlyArray<Tear> = [
  {
    from: [-0.195, -0.012],
    to: [0.185, 0.012],
    bow: 0.016,
    half: 0.0165,
    threads: [0.31, 0.45, 0.7],
  },
  {
    from: [-0.12, -0.076],
    to: [0.14, -0.05],
    bow: 0.011,
    half: 0.0095,
    threads: [0.4, 0.63],
  },
  branch([-0.1, 0.002], [-0.046, 0.05], 0.0058, 0.006),
  branch([-0.012, 0.014], [0.062, 0.06], 0.0066, 0.009),
  branch([0.075, 0.016], [0.108, 0.05], 0.0046, -0.004),
  branch([-0.052, 0.006], [-0.094, -0.03], 0.005, 0.006),
  branch([0.038, 0.012], [-0.012, -0.024], 0.0056, -0.006),
  branch([0.03, -0.054], [-0.026, -0.094], 0.0052, 0.007),
]
/** The skin is raised along a tear: how high in shares of how wide it gapes, and how far beside it. */
const lip = {
  height: 0.28,
  reach: 0.006,
}
/** half as wide as a thread of skin, and how much of the depth it fills */
const thread = {
  fill: 0.72,
  half: 0.0035,
}
/** the middle of the bag, and the way from there out to the scar, along it and across */
const middle = v(0.46, 2.44, 0.42)
const out = v(0.33, -0.02, 1).normalize()
const along = v(0.78, 0.62, 0).projectOnPlane(out).normalize()
const across = out.clone().cross(along)
/** a place on the plane of the scar, and how far in front of the middle of the bag it is */
const unroll = (place: Vector3) => {
  const offset = place.clone().sub(middle)
  return [offset.dot(along), offset.dot(across), offset.dot(out)] as const
}
/** how far a place is from the middle of a tear, and what the tear is like there */
const measure = (x: number, y: number, {bow, from, half, isBranch, to}: Tear) => {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  const length = hypot(dx, dy)
  const share = clamp(((x - from[0]) * dx + (y - from[1]) * dy) / length ** 2, 0, 1)
  const middling = 4 * share * (1 - share)
  const aside = bow * middling / length
  /** from 1 where it gapes the most to 0 where it ends */
  const open = isBranch ? 1 - share : middling
  return {
    distance: hypot(x - from[0] - share * dx + aside * dy, y - from[1] - share * dy - aside * dx),
    // Nothing tears along a straight line.
    gape: half * open ** 0.75 * (1 + 0.13 * sin(share * 17 + 1) + 0.08 * sin(share * 39)),
    length,
    open,
    share,
  }
}
/** a hill of height 1 around 0 */
const bell = (x: number, reach: number) => exp(-((x / reach) ** 2))

/** The scars on the head of the kraken, from whatever had it by the head before. */
export default class Scars implements Relief {
  at(place: Vector3) {
    const [x, y, height] = unroll(place)
    if (height < 0) {
      return 0 // on the back of the head
    }
    let cut = 0
    let raised = 0
    for (const tear of tears) {
      const {distance, gape, length, open, share} = measure(x, y, tear)
      const beside = distance - gape
      if (beside > 3 * lip.reach) {
        continue
      }
      raised = max(raised, lip.height * tear.half * open ** 0.5 * bell(beside, lip.reach))
      if (beside >= 0) {
        continue
      }
      const held = max(0, ...(tear.threads ?? []).map(at => bell((share - at) * length, thread.half)))
      const depth = (0.004 + 0.75 * tear.half) * open ** 0.75
      cut = max(cut, depth * (1 - (distance / gape) ** 1.5) ** 0.85 * (1 - thread.fill * held))
    }
    return raised - cut
  }

  /** how far a place is from the nearest tear */
  distance(place: Vector3) {
    const [x, y, height] = unroll(place)
    return height < 0 ? Infinity : max(0, min(...tears.map(tear => {
      const {distance, gape} = measure(x, y, tear)
      return distance - gape
    })))
  }

  /** The finest faces are in the tears. Away from them, they grow. */
  grain(place: Vector3) {
    return max(0.001, 0.4 * this.distance(place))
  }
}
