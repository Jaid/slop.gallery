import type {Node} from 'three/webgpu'

import {cos, exp, float, sin, vec2} from 'three/tsl'

/** a size in a node graph: a number, or a node that tells it */
export type Size = Node<'float'> | number

/** how far beyond the rim a portal ring comes to rest, in radii of the disc, short of where the glow fades out */
export const settling = 1.25
/** seconds after it left the rim by which every shockwave the portal’s glow draws by itself has died away */
export const shockwaveLifetime = 0.65
/** seconds over which a shockwave that the next one takes over before it has died away by itself dies away its own way, gone right as the next one leaves the rim */
export const handover = 0.1
/** a whole turn, in radians */
export const turn = Math.PI * 2

/** a bell curve over `distance`, 1 at 0 and about 0.37 at `size` */
export const bell = (distance: Node<'float'>, size: Size) => {
  const scaled = distance.div(size)
  return exp(scaled.mul(scaled).negate())
}

/** How far beyond the rim, in radii of the disc, something has come `age` seconds after it left it at `speed` radii per second, slowing to a halt `reach` radii out. */
export const coasted = (age: Node<'float'>, speed: Node<'float'>, reach: Size = settling) => float(1).sub(exp(age.mul(speed).div(reach).negate())).mul(reach)

/** a point `scale` out on a circle round the angle, for noise that closes round the ring without a seam */
export const circle = (angle: Node<'float'>, scale: Size) => vec2(cos(angle), sin(angle)).mul(scale)
