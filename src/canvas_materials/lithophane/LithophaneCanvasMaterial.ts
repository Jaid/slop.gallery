import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {color, luminance, texture, uv, vec2, vec3} from 'three/tsl'

import {slopeNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {millimeters} from '../lib/influence.ts'

const toolSpan = 0.0022
const reliefDepth = 0.0028

/** A carved porcelain panel whose thinnest parts pass the most light. */
export default class LithophaneCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Lithophane: warm light passes through carved porcelain, glowing where the image is cut thin and fading to umber where it is thick.'
  override readonly strength = 1
  override readonly title = 'Porcelain lithophane'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `the cut averages over ${millimeters(toolSpan * this.scale)} or a pixel, whichever is wider`,
      },
      {
        base: 'light',
        description: 'satin porcelain catches room light on the carved relief; a warm backing glow dims as the porcelain thickens',
      },
      {
        base: 'texture',
        description: `luminance controls the thickness and the shape of the relief, with up to ${millimeters(reliefDepth * this.scale)} carved away in the highlights`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {map, uvPerMeter}: CanvasSurface) {
    const at = uv()
    const span = uvPerMeter.mul(toolSpan * this.scale).max(at.fwidth()).toVar('lithophaneSpan')
    const dx = vec2(span.x, 0)
    const dy = vec2(0, span.y)
    const thickness = (sample: Node<'vec2'>) => luminance(texture(map, sample.clamp()).grad(dx, dy).rgb).clamp().sqrt().oneMinus()
    const porcelain = thickness(at).toVar('lithophaneThickness')
    const slope = vec2(thickness(at.add(dx)).sub(thickness(at.sub(dx))), thickness(at.add(dy)).sub(thickness(at.sub(dy)))).div(span.mul(2)).mul(uvPerMeter).mul(reliefDepth * this.scale)
    // Beer–Lambert absorption: thicker porcelain passes proportionally less blue than red.
    // Emission approximates a fixed backing lamp without a transmission pass or another mesh.
    material.emissiveNode = vec3(-2.75, -3.9, -5.2).mul(porcelain).exp().mul(vec3(0.84, 0.72, 0.53))
    material.colorNode = color(0xD7_C5_AD).mul(0.13)
    material.normalNode = slopeNormal(slope)
    material.roughness = 0.48
    material.clearcoat = 0.14
    material.clearcoatRoughness = 0.36
  }
}
