import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {float, mix, uv, vec2, vec3} from 'three/tsl'

import {insideBy} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'
import {foilInk, foilSpectrum, foilSurface, printFoil} from '../lib/foil.ts'

/** how the plates were cut: the material’s fields, or the proof editor’s sliders */
export type IntaglioRareKnobs = {
  /** how wide the grooves are, 0 to 1 */
  cut: Amount
  /** how far dark ink resists the cuts, 0 to 1 */
  resist: Amount
  /** how far apart the cuts lie against the spacing they were made at, which the ink is averaged over too */
  scale: Amount
}

/** over how many meters the ink is averaged at scale 1 */
export const inkSpan = 0.013
/** how many meters half a groove is wide at scale 1 for each unit of its width setting, as it was tuned where the plates climb 7.8 per meter, typical of the pictures */
const cutScale = 0.0171
/** how much of the space between two cuts a groove takes at most, where they crowd too closely for its full width */
const crowded = 0.2

/** Three engraved plates: the grooves follow level sets of the individual color channels, catching the light across the local slope. */
export default function paintIntaglioRare(material: MeshPhysicalNodeMaterial, canvas: CanvasSurface, knobs: IntaglioRareKnobs) {
  const surface = foilSurface(canvas)
  const {half, uvPerMeter} = surface
  const scale = amountNode(knobs.scale)
  const resist = amountNode(knobs.resist)
  const span = scale.mul(inkSpan)
  const dx = vec2(uvPerMeter.x.mul(span), 0)
  const dy = vec2(0, uvPerMeter.y.mul(span))
  const sample = (at: Node<'vec2'>) => foilInk(surface, at, span)
  const ink = sample(uv())
  const gx = sample(uv().add(dx)).sub(sample(uv().sub(dx)))
  const gy = sample(uv().add(dy)).sub(sample(uv().sub(dy)))
  // A groove is as wide in meters wherever it runs, in steps of phase as far as the plate climbs across that width.
  const grooveWidth = amountNode(knobs.cut).mul(0.16).add(0.035).mul(cutScale * 7.5).div(span.mul(2))
  const plate = (channel: 'b' | 'g' | 'r', register: number, cast: Node<'vec3'>) => {
    const phase = ink[channel].mul(float(7.5).div(scale)).add(register)
    const footprint = phase.fwidth()
    const gradient = vec2(gx[channel], gy[channel])
    const slope = gradient.length()
    const halfWidth = slope.mul(grooveWidth).min(crowded)
    const band = insideBy(phase.fract().sub(0.5).abs().sub(halfWidth), footprint).mul(footprint.smoothstep(0.42, 0.87).oneMinus())
    const normal = gradient.div(slope.max(0.001))
    const glint = half.xy.dot(normal).sub(register * 0.47).abs().smoothstep(0.02, 0.4).oneMinus()
    const transfer = mix(float(1), ink[channel].smoothstep(0.1, 0.74), resist)
    const mask = band.mul(slope.smoothstep(0.012, 0.12)).mul(transfer).mul(glint.mul(0.82).add(0.18))
    return {
      mask,
      color: mix(cast, foilSpectrum(normal.y.mul(0.19).add(register).add(half.x.mul(0.53))), glint.mul(0.56)),
    }
  }
  printFoil(material, surface, [plate('r', 0.04, vec3(1, 0.55, 0.31)), plate('g', 0.33, vec3(0.72, 1, 0.82)), plate('b', 0.64, vec3(0.43, 0.62, 1))], 1, 1.75)
}
