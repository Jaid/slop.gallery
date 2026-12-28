import type {Section} from '../lib/sections.ts'
import type {Vector3} from 'three/webgpu'

import {clamp, lerp, smoothstep} from 'math'

import {between, samples} from '../lib/sections.ts'

const {abs, max, PI, sin} = Math

export type Feather = {
  /** half its breadth */
  breadth: number
  /** how far its vanes droop beside the shaft, as a share of the breadth */
  camber?: number
  /** where its upper side looks, by the share of the way to its tip */
  facing: (t: number) => Vector3
  /** whether its underside lies on something */
  isLying?: boolean
  /** from 0 for a blade of folded paper to 1 for a living feather */
  life: number
  /** the line of its shaft, by the share of the way to its tip */
  shaft: (t: number) => Vector3
  /** how much narrower the vane on the leading side is, negative if that is the other side */
  skew?: number
  /** how much it narrows toward the tip, as the outer primaries of a crane do */
  slot?: number
  /** half the thickness at the shaft */
  stout: number
}

/** The shares of the way to put sections at, hardly any near the root, which other feathers cover. */
export const cuts = {
  blade: [0, 0.32, 0.64, 1],
  covert: [0, 0.45, 0.8, 0.945, 1],
  scale: [0, 0.45, 0.85, 1],
  small: [0, 0.42, 0.76, 0.935, 1],
  flight: [0, 0.3, 0.52, 0.72, 0.86, 0.945, 0.985, 1],
} as const

/** The stations of a loop across the upper side and back below it. Nobody sees the underside of what lies on something, so that is flat. */
const across = {
  both: [-1, -0.5, 0, 0.5, 1, 0.5, 0, -0.5, -1],
  upper: [-1, -0.5, 0, 0.5, 1, -1],
} as const
const upper = 4
/** how broad a feather is at a share of the way, up to 1 */
const outline = (t: number, life: number, slot: number, root: number) => {
  const folded = t < 0.64 ? 0.42 + 0.58 * t / 0.64 : (1 - t) / 0.36
  const from = 0.7 - 0.24 * slot
  const rounded = lerp(root, 1, smoothstep(0, 0.34, t)) * max(0, 1 - clamp((t - from) / (1 - from), 0, 1) ** 2.3) ** 0.58
  const narrowed = 1 - 0.36 * slot * smoothstep(0.36, 0.6, t)
  return lerp(folded, rounded * narrowed, life)
}

/** How far barbs stand out of the face of a feather in meters, not at all in realtime. `u` runs from -1 at one edge to 1 at the other. */
export type Barbs = (t: number, u: number) => number

const plain: Barbs = () => 0

/** what makes a feather finer than it is in realtime */
export type Finish = {
  barbs?: Barbs
  /** how many times as finely as everything else it is carved across the shaft and along it, which the barbs need */
  fineness?: {
    across: number
    along: number
  }
}

/** A closed blade with a shaft and two vanes. It ends in a point on either end. */
export default function plume(detail: number, steps: ReadonlyArray<number>, {breadth, camber = 0.22, facing, isLying = false, life, shaft, skew = 0, slot = 0, stout}: Feather, {barbs = plain, fineness: {across: wider, along: longer} = {
  across: 1,
  along: 1,
}}: Finish = {}): Array<Section> {
  const lengthwise = detail * longer
  const crosswise = detail * wider
  const count = (steps.length - 1) * lengthwise
  const loop = isLying ? across.upper : across.both
  return samples(count + 1, i => {
    const t = between(steps, i / lengthwise)
    const point = shaft(t)
    if (i === 0 || i === count) {
      return [point]
    }
    const tangent = shaft(clamp(t + 0.01, 0, 1)).sub(shaft(clamp(t - 0.01, 0, 1))).normalize()
    const normal = facing(t)
    normal.addScaledVector(tangent, -normal.dot(tangent)).normalize()
    const side = normal.clone().cross(tangent)
    // What lies on the skin comes out of it at almost its full breadth, a quill stands free.
    const root = isLying ? smoothstep(0, 0.3, t) : 1
    const wide = breadth * outline(t, life, slot, isLying ? 0.8 : 0.45) * (isLying ? Math.min(1, t / 0.12) ** 0.5 : 1)
    return samples((loop.length - 1) * crosswise, k => {
      const step = k / crosswise
      const u = between(loop, step)
      const isUpper = step <= upper
      const reach = wide * (1 + (u > 0 ? -skew : skew) * life)
      // A living vane arches away from its shaft, while a folded one stays flat on both sides of the crease.
      const droop = camber * wide * lerp(1.25 * abs(u), u * u, life)
      const thick = stout * lerp(0.35, 1, root) * (1 - 0.8 * t) * (1 - abs(u)) ** lerp(0.5, 0.8, life)
      // Barbs never cut deeper than the vane is thick, or its underside would come through.
      const relief = max(barbs(t, u), -0.8 * thick)
      const ridge = root * life * stout * 1.1 * (1 - 0.75 * t) * max(0, 1 - abs(u) * 4)
      const lift = (isUpper ? thick + ridge + relief : -thick - 0.6 * ridge - relief) - droop
      return point.clone().addScaledVector(side, u * reach).addScaledVector(normal, lift)
    })
  })
}

/** A shaft that leaves its root in one direction and bends on its way to the tip, by a share of its length. */
export const bent = (root: Vector3, tip: Vector3, bow: Vector3) => (t: number) => root.clone().lerp(tip, t).addScaledVector(bow, sin(PI * t) * 0.8 + 0.2 * t * (1 - t))
