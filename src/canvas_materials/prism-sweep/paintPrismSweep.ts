import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {mix, uv, vec2, vec3} from 'three/tsl'

import {amountNode} from '../lib/canvasSurface.ts'
import {foilInk, foilSpectrum, foilSurface, printFoil} from '../lib/foil.ts'

/** how the gratings were exposed: the material’s fields, or the proof editor’s sliders */
export type PrismSweepKnobs = {
  /** how far each sweep spreads into a rainbow, 0 for silver to 1 */
  dispersion: Amount
  /** how wide each sweep’s ribbon is, 0 to 1 */
  width: Amount
}

/** Three gratings exposed through the separations: an ink’s density determines where in the sweep its color catches. */
export default function paintPrismSweep(material: MeshPhysicalNodeMaterial, canvas: CanvasSurface, knobs: PrismSweepKnobs) {
  const surface = foilSurface(canvas)
  const {half, position} = surface
  const dispersion = amountNode(knobs.dispersion)
  const ribbon = amountNode(knobs.width).mul(0.26).add(0.045)
  const ink = foilInk(surface, uv(), 0.005)
  const axis = vec2(0.85, 0.52)
  const rake = position.dot(axis).mul(0.35).sub(half.xy.dot(axis).mul(1.62))
  const plate = (value: Node<'float'>, other: Node<'float'>, phase: number) => {
    const along = rake.add(value.mul(0.92)).sub(other.sub(value).mul(0.24)).add(phase * 0.13).fract().sub(0.5).div(ribbon)
    const band = along.abs().smoothstep(0.1, 1).oneMinus()
    const color = foilSpectrum(along.mul(dispersion.mul(0.25)).add(phase).add(half.y.mul(0.3)))
    return {
      mask: band.mul(value.mul(0.85).add(0.15)),
      color: mix(vec3(0.9, 0.94, 1), color, dispersion),
    }
  }
  printFoil(material, surface, [plate(ink.r, ink.g, 0.02), plate(ink.g, ink.b, 0.35), plate(ink.b, ink.r, 0.68)], 0.93, 1.65)
}
