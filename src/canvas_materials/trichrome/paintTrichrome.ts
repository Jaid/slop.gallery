import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mix, step, texture, uv, vec2, vec3} from 'three/tsl'

import {inside} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'

/** how the sheets are printed and stacked: the material’s fields, or the proof editor’s sliders */
export type TrichromeKnobs = {
  /** how far apart the sheets lie, against what they were made with */
  gap: Amount
  /** how large the halftone dots are against the size they were made at, which the position is divided by already */
  scale: Amount
  /** how much the halftone dots show over flat ink, 0 to 1 */
  screen: Amount
  /** how much of the finish shows, as the sheets slide apart by it too */
  strength: Amount
}

/** how far apart the halftone dots lie, in meters at scale 1 */
export const dotPitch = 0.0085

/** Three transparent sheets of subtractive ink, registered head-on and separated by the optical path through their spacers at a slant. */
export default function paintTrichrome(material: MeshPhysicalNodeMaterial, {fine, image, map, position, uvPerMeter, view}: CanvasSurface, knobs: TrichromeKnobs) {
  const ray = view.xy.div(view.z.max(0.45)).mul(amountNode(knobs.gap).mul(0.012).mul(knobs.strength))
  const dots = fine(dotPitch).mul(knobs.screen)
  const plate = (channel: 'b' | 'g' | 'r', angle: number, depth: number) => {
    const shift = ray.mul(depth)
    const sample = depth ? texture(map, uv().sub(shift.mul(uvPerMeter)).clamp())[channel] : image[channel]
    const ink = sample.sqrt().oneMinus()
    const screenPosition = (depth ? position.sub(shift.div(knobs.scale)) : position).div(dotPitch)
    const x = Math.cos(angle)
    const y = Math.sin(angle)
    const cell = vec2(screenPosition.dot(vec2(x, y)), screenPosition.dot(vec2(-y, x))).fract().sub(0.5).abs()
    // Inverse area of a diamond on a square grid: dots grow into touching diamonds, then the pinholes between them shrink away.
    const radius = mix(ink.mul(0.5).sqrt(), ink.oneMinus().mul(0.5).sqrt().oneMinus(), step(0.5, ink))
    return mix(ink, inside(cell.x.add(cell.y).sub(radius)), dots).oneMinus()
  }
  const pigment = vec3(plate('r', Math.PI / 12, -1), plate('g', Math.PI * 5 / 12, 0), plate('b', 0, 1)).toVar('trichromePigment')
  material.colorNode = pigment.mul(pigment).mul(0.965).add(vec3(0.021, 0.016, 0.012))
  material.roughness = 0.54
  material.clearcoat = 0.34
  material.clearcoatRoughness = 0.22
}
