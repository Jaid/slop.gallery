import type {Node} from 'three/webgpu'

import {cos, exp, float, fract, sin, vec2} from 'three/tsl'

/** a size in a node graph: a number, or a node that tells it */
export type Size = Node<'float'> | number

/** how far the portal’s glow reaches from its middle, in radii of its disc, or of the circle the latest shockwave’s ring is drawn in while that is bigger, fading out over its last 30%: the halo, the lens and the shockwaves keep within it */
export const glowReach = 3.2
/** how far beyond the rim a portal ring comes to rest by itself, in radii of its circle, short of where the glow fades out */
export const settling = 1.25
/** seconds after it left the rim by which every shockwave the portal’s glow draws by itself has died away */
export const shockwaveLifetime = 0.65
/** how fast a shockwave none of a fusion’s moments sends out runs out by itself, the recoil’s or a fizzle’s pop, in radii of the disc it leaves per second */
export const plainShockwaveSpeed = 6
/** seconds over which a shockwave that the next one takes over before it has died away by itself dies away its own way, gone right as the next one leaves the rim */
export const handover = 0.1
/** a whole turn, in radians */
export const turn = Math.PI * 2

/** a bell curve over `distance`, 1 at 0 and about 0.37 at `size` */
export const bell = (distance: Node<'float'>, size: Size) => {
  const scaled = distance.div(size)
  return exp(scaled.mul(scaled).negate())
}

/** Signed angle to the nearest of a circle of evenly spaced marks. */
export const repeat = (angle: Node<'float'>, count: number) => fract(angle.mul(count / turn).add(0.5)).sub(0.5).mul(turn / count)

/** A hot thread with a wider penumbra. */
export const thread = (d: Node<'float'>, width = 0.006) => bell(d, width).add(bell(d, width * 3.8).mul(0.17))

/** How far beyond the rim, in radii of the disc, something has come `age` seconds after it left it at `speed` radii per second, slowing to a halt `reach` radii out. */
export const coasted = (age: Node<'float'>, speed: Node<'float'>, reach: Size = settling) => float(1).sub(exp(age.mul(speed).div(reach).negate())).mul(reach)

/** a point `scale` out on a circle round the angle, for noise that closes round the ring without a seam */
export const circle = (angle: Node<'float'>, scale: Size) => vec2(cos(angle), sin(angle)).mul(scale)
