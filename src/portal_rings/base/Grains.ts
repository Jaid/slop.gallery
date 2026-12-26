import type {Size} from '../lib/ringNodes.ts'
import type {RingInputs} from './PortalRing.ts'
import type {Node} from 'three/webgpu'

/** what a grain is placed and lit by: what the glow draws the ring from but for the point it draws, and the grain’s own numbers */
export type GrainInputs = Omit<RingInputs, 'angle' | 'rho'> & {
  index: Node<'uint'>
  /** a fixed number of its own from 0 to 1, another for every whole `salt` */
  roll: (salt: number) => Node<'float'>
  /** its place among all of them, from 0 to 1, no two at the same */
  share: Node<'float'>
}

/** one grain of light at the moment, its lengths in radii of the ring’s own circle, like the `rho` of {@link RingInputs} */
export type Grain = {
  /** where it is from the portal’s middle: to the right and up on the screen and toward the viewer */
  at: Node<'vec3'>
  light: Node<'vec3'>
  /** up to four numbers its {@link Grains.sprite} takes */
  look?: Node<'vec4'>
  /** how far it reaches from its middle, fading out on the way; never less than about a pixel, where it gets fainter instead */
  size: Size
  /** how much it hides of what is behind it where it is the brightest, from 0 to 1, for one of matter rather than light */
  solid?: Size
  /** where its streak ends, from its middle, drawn out behind it as its tail tapers off */
  streak?: Node<'vec3'>
}

/** Thousands of grains of light that a portal ring is made of besides its glow, or falls apart into. They fly in the room rather than on a disc, in front of the portal and behind it, and take a draw of their own, which costs nothing while the ring doesn’t show. */
export type Grains = {
  count: number
  draw: (inputs: GrainInputs) => Grain
  /** whether they lie over what the ring’s glow covers, like lamps on a hull, instead of behind it */
  over?: boolean
  /** how bright it is at a point from −1 to 1 along both axes of its square, instead of a soft round dot, and how much it covers there, which its `solid` scales */
  sprite?: (point: Node<'vec2'>, look: Node<'vec4'>) => {
    cover?: Node<'float'>
    light: Node<'float'> | Node<'vec3'>
  }
}
