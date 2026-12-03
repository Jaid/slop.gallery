import type {Amount, CanvasSurface} from './canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {texture, uv, vec2, vec3} from 'three/tsl'

import foilAngles from './foilAngles.ts'

/** The surface of a foil: the key light’s and the viewer’s half vector in print space, and how directly the key shines on its face. */
export type FoilSurface = CanvasSurface & {
  facing: Node<'float'>
  half: Node<'vec3'>
}
/** a foil exposed through one color separation: where it catches and in which color */
export type Separation = {
  color: Node<'vec3'>
  mask: Node<'float'>
}

/** The surface with its foil’s angles to the key light in whatever scene renders it. */
export const foilSurface = (surface: CanvasSurface): FoilSurface => ({
  ...surface,
  ...foilAngles(surface.view),
})

/** Exposes the three RGB plates in perceptual space over a physical patch of ink, filtered to at least the pixel footprint. */
export function foilInk({map, uvPerMeter}: CanvasSurface, at: Node<'vec2'>, span: Amount) {
  const area = uvPerMeter.mul(span).max(uv().fwidth())
  return texture(map, at.clamp()).grad(vec2(area.x, 0), vec2(0, area.y)).rgb.sqrt().toVar()
}

/** Mixes the foil exposed through three color separations over the ink, preserving differences in its density even in a flash. */
export function printFoil(material: MeshPhysicalNodeMaterial, {image, luminance, facing}: FoilSurface, [r, g, b]: [Separation, Separation, Separation], coverage: number, gain: number) {
  const sum = r.mask.add(g.mask).add(b.mask)
  const color = r.color.mul(r.mask).add(g.color.mul(g.mask)).add(b.color.mul(b.mask)).div(sum.max(0.0001))
  const mask = sum.mul(coverage).mul(facing).clamp().toVar('foilMask')
  const stock = luminance.sqrt().mul(0.32).add(0.28)
  material.colorNode = image.mul(mask.mul(-0.26).add(0.97)).add(color.mul(stock).mul(mask).mul(gain))
  material.metalnessNode = mask.mul(0.24)
  material.roughnessNode = mask.mul(-0.36).add(0.68)
  material.clearcoat = 0.22
  material.clearcoatRoughness = 0.28
}

/** The color of an optical phase in turns, with smooth peaks between spectral bands. */
export function foilSpectrum(phase: Node<'float'>) {
  return vec3(0, -0.34, -0.66).add(phase).mul(2 * Math.PI).cos().mul(0.5).add(0.5).pow(1.6).mul(0.94).add(0.06)
}
