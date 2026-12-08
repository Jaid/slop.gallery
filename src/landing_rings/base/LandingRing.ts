import type {Node} from 'three/webgpu'

import {float, smoothstep} from 'three/tsl'

/** what a landing ring is drawn from in the portal’s glow, a quad that faces the camera */
export type RingInputs = {
  /** seconds since the ring of silk landed */
  age: Node<'float'>
  /** the angle round the disc’s middle, in radians */
  angle: Node<'float'>
  /** seconds the portal is open */
  clock: Node<'float'>
  /** the disc’s radius in meters */
  radius: Node<'float'>
  /** how far from the disc’s middle, in its radii */
  rho: Node<'float'>
  rim: Node<'color'>
  /** how fast it leaves the rim, in radii of the disc per second, as fast as every shockwave */
  speed: Node<'float'>
  /** how bright it is, as the shockwaves’ strength */
  strength: Node<'float'>
  swirl: Node<'color'>
}

/**
 * How the shockwave greeting the ring of silk’s landing looks as a fusion’s intro ends: a ring of light of its own in the portal’s glow, which leaves the rim and comes to rest beyond it. Every portal of a game draws the one its seed rolled, see `src/lib/gallery/fusion/landingRing.ts`.
 * It builds its nodes only once the glow asks for them, so a page compiles the one it draws and no other.
 */
export default abstract class LandingRing {
  /** a sentence or two on what it looks like */
  abstract readonly description: string
  abstract readonly id: string
  /** seconds after the landing by which it has faded out, from when the glow no longer draws it */
  abstract readonly lifetime: number
  abstract readonly title: string

  /** Its light in the portal’s glow, which takes the place of the shockwave greeting the landing for as long as that is the latest; nothing for a shockwave like any other, which the glow draws anyway. */
  abstract glow(inputs: RingInputs): Node<'vec3'> | undefined

  /** How much of it is left `age` seconds after the landing, fading out from `from` seconds on until it is gone at its lifetime. */
  protected left(age: Node<'float'>, from: number) {
    return float(1).sub(smoothstep(from, this.lifetime, age))
  }
}
