import type {Scalar} from './Ink.ts'
import type Ink from './Ink.ts'
import type {Node} from 'three/webgpu'

import {cameraPosition, cameraWorldMatrix, cross, exp, float, hash, mix, select, smoothstep, varying, vec2, vec3, vec4} from 'three/tsl'

import {orbNoise} from '#src/orbs/lib/noise.ts'
import {ridge, unit} from '#src/portal_rings/lib/patterns.ts'

export type Light = Node<'vec3'>
export const turn = Math.PI * 2
export const gone = (age: Scalar, end: Scalar | number, span: number) => smoothstep(typeof end === 'number' ? end - span : end.sub(span), end, age).oneMinus()
/** Numbers the stamps of a stroke in the order they are laid down, starting over with each stroke, so several of them can make up one figure. */
export function counter() {
  let before = Infinity
  let index = 0
  return (meters: number) => {
    index = meters < before ? 0 : index + 1
    before = meters
    return index
  }
}
/** A quad turned to the eye. */
export const facing = (point: Node<'vec2'>): Light => cameraWorldMatrix.mul(vec4(point, 0, 0)).xyz
/** To the side of the stroke as the eye sees it, the way a strip widens. */
export const aside = ({axis, center}: {
  axis: Light
  center: Light
}): Light => cross(cameraPosition.sub(center), axis).normalize()
/** A quad drawn out along a heading and turned to the eye, so many meters to both sides. */
export const drawn = (p: Node<'vec2'>, center: Light, heading: Light, length: Scalar | number, width: Scalar | number): Light => heading.mul(p.x.mul(length)).add(cross(cameraPosition.sub(center), heading).normalize().mul(p.y.mul(width)))
/** How far something thrown out at one meter a second has come after a while, and how fast it still is, as the air slows it. */
export const thrown = (time: Scalar, drag: number) => {
  const speed = exp(time.mul(-drag))
  return {
    far: speed.oneMinus().div(drag),
    speed,
  }
}
/** A pen for many threads of one width, given how much of the strip a pixel covers: it draws each as wide as `line` of the game’s `Ink` does, but asks for its width only once, and also where the distance jumps from one thread to the next. */
export const pen = (footprint: Scalar, radius: number) => {
  const width = footprint.mul(0.42).pow2().add(radius ** 2).sqrt().toVar()
  const shine = float(radius).div(width).toVar()
  return (distance: Scalar): Scalar => exp(distance.div(width).pow2().negate()).mul(shine)
}
/** A vector from −0.5 to 0.5 along each axis, always the same one for a seed. */
export const scattered = (seed: Scalar): Light => vec3(hash(seed), hash(seed.add(131)), hash(seed.add(277))).sub(0.5)
/** Numbers that only change slowly along the stroke, worked out at its marks instead of at every pixel. The marks lie up to 7 cm apart, so nothing finer than about 25 cm belongs in here. */
export const slowly = (count: number, value: (index: number) => Scalar) => {
  const packs = Array.from({length: Math.ceil(count / 4)}, (_, pack) => {
    const [x, y, z, w] = [0, 1, 2, 3].map(index => (pack * 4 + index < count ? value(pack * 4 + index) : float(0)))
    return varying(vec4(x, y, z, w))
  })
  return (index: number): Scalar => packs[Math.floor(index / 4)][(['x', 'y', 'z', 'w'] as const)[index % 4]]
}
/** Works light out only where enough of it shows. No `line` can go in there, as it asks the neighboring pixels how wide one is. */
export const only = (shown: Scalar, light: Light): Light => select(shown.greaterThan(4e-3), light, vec3(0)).toVar()
/**
 * A strip’s own light turning into mist as it goes, so the mist keeps its shape and its colors.
 * `across` is where a point of it was before it billowed out, `thick` what its light is multiplied by, wisps and banks that thin out in drifting patches, and `mist` how far it has dissolved, from 0 to 1.
 */
export const misted = (ink: Ink, meters: Scalar, y: Scalar, heat: Scalar, {from = 0.3, over = 0.5, stir = 0.06, wide = 1.2} = {}) => {
  const mist = smoothstep(from, from + over, heat).toVar()
  const flow = vec3(meters.mul(1.9), y.mul(4), ink.offset)
  const eddies = orbNoise(flow.add(vec3(0, mist.mul(0.7), ink.clock.mul(0.2)))).x
  const curls = orbNoise(flow.mul(2.9).add(vec3(0, mist.mul(-1.1), 7.7))).y
  const loose = y.sub(eddies.mul(0.7).add(curls.mul(0.3)).mul(mist).mul(stir)).div(mist.mul(wide).add(1))
  const still = vec3(meters.mul(4.6), y.mul(9), ink.offset.add(mist.mul(0.5)))
  const at = still.add(orbNoise(still.mul(0.9)).xyz.mul(0.5))
  const banks = orbNoise(at)
  const wisps = ridge(banks.x, 4.5).mul(0.66).add(ridge(orbNoise(at.mul(2.3).add(3.7)).y, 4.5).mul(0.6))
  const thinning = mist.mul(1.3)
  const air = smoothstep(thinning.sub(0.62), thinning.sub(0.04), eddies.mul(0.62).add(curls.mul(0.2)).add(0.5)).mul(mist.oneMinus().max(0).pow(0.5))
  const thinned = mix(float(1), wisps.add(unit(banks.z.mul(1.5)).mul(0.34)).mul(1.5), smoothstep(0.02, 0.34, mist)).mul(air)
  // It costs nothing until it lets go.
  const seen = select(mist.greaterThan(1e-3), vec2(loose, thinned), vec2(y, 1)).toVar()
  return {
    across: seen.x,
    mist,
    thick: seen.y,
  }
}
