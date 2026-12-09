import type {Node} from 'three/webgpu'

import {float, smoothstep} from 'three/tsl'

import {handover} from '../lib/ringNodes.ts'

/** what a portal ring is drawn from in the portal’s glow, a quad that faces the camera */
export type RingInputs = {
  /** seconds since its shockwave left the rim */
  age: Node<'float'>
  /** the angle round the disc’s middle, in radians */
  angle: Node<'float'>
  /** seconds the portal is open */
  clock: Node<'float'>
  /** seconds it lives by itself, unless the next shockwave takes over before: its lifetime, as much longer or shorter as the feel has its moment’s life */
  life: Node<'float'>
  /** the radius in meters of the disc it leaves, as the disc was the moment it left the rim, as it would be at its moment’s scale of 1, for its parts that are a size in meters rather than in radii, so they scale along with the rest of it */
  radius: Node<'float'>
  /** how far from the portal’s middle, in radii of the circle it leaves: the disc as it was the moment it left the rim, however the disc swelled, shrank or vanished since, and as much bigger or smaller as the feel has its moment’s scale, or the disc’s full size for the vanish’s, whose disc is gone */
  rho: Node<'float'>
  rim: Node<'color'>
  /** how fast it leaves the rim, in radii of the circle it leaves per second, as fast as its moment’s shockwave */
  speed: Node<'float'>
  /** how bright it is, as the strength of the shockwave it draws: 2 for the landing’s, less for the other moments’ */
  strength: Node<'float'>
  swirl: Node<'color'>
  /** seconds after it left the rim that the next shockwave takes over from it, over the last {@link handover} of which it dies away its own way, or far more than it lives if the portal foresees none to */
  until: Node<'float'>
}

/**
 * How the shockwave of one of a fusion’s moments looks, like the ring of silk’s landing: a ring of light of its own in the portal’s glow, which leaves the rim and comes to rest beyond it. Every portal of a game draws the one each moment has, see `src/lib/gallery/fusion/portalRings.ts`.
 * The portal draws only one at a time: it fades out by itself as its life ends, but if the next shockwave takes over before, it dies away its own way over the last {@link handover} seconds before, never popping away (see {@link ending}).
 * It builds its nodes only once the glow asks for them, so a page compiles the ones it draws and no other.
 */
export default abstract class PortalRing {
  /** a sentence or two on what it looks like */
  abstract readonly description: string
  abstract readonly id: string
  /** seconds after its shockwave left the rim by which it has faded out by itself, from when the glow no longer draws it, which its moment’s life stretches or shrinks */
  abstract readonly lifetime: number
  abstract readonly title: string

  /** How far it has died away as the next shockwave takes over from it, its own way, from 0 until the last {@link handover} seconds before to 1 as the next one leaves the rim, by when nothing of it may show. */
  protected ending({age, until}: RingInputs) {
    return smoothstep(until.sub(handover), until, age)
  }

  /** Its light in the portal’s glow, which takes the place of its moment’s shockwave for as long as that is the latest; nothing for a shockwave like any other, which the glow draws anyway. */
  abstract glow(inputs: RingInputs): Node<'vec3'> | undefined

  /** How much of it is left `age` seconds after its shockwave left the rim, fading out from `from` seconds on until it is gone as its life ends, both as much later or sooner as its life is longer or shorter than its lifetime. */
  protected left({age, life}: RingInputs, from: number) {
    return float(1).sub(smoothstep(life.mul(from / this.lifetime), life, age))
  }

  /** What is left of it as it dies away the next shockwave taking over, `ending` as far as {@link ending} tells, once its own way of dying away has done what it does: all of it over the first half of its handover, nothing as it ends. */
  protected remains(ending: Node<'float'>) {
    return float(1).sub(smoothstep(0.5, 1, ending))
  }
}
