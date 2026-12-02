import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {vec3} from 'three/tsl'

import CanvasMaterial from '../base/CanvasMaterial.ts'

/** Water-white glaze for the Transparent Orb: the print is unlit, but the glass over it catches the light. */
export default class ClearGlazeCanvasMaterial extends CanvasMaterial {
  override readonly description = 'A water-white glaze over the unchanged print, with soft reflections and no tint or distortion.'
  override readonly strength = 0.58
  override readonly title = 'Clear glaze'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'light',
        description: 'soft dielectric reflections from a flat glaze, most visible under raking light',
      },
      {
        base: 'texture',
        description: 'RGB unchanged beneath the reflections; room lighting does not shade the ink',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {image}: CanvasSurface) {
    // Black diffuse leaves just the dielectric reflection on top of the original print.
    material.colorNode = vec3(0)
    material.emissiveNode = image
    material.ior = 1.46
    material.roughness = 0.22
  }
}
