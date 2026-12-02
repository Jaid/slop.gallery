import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mix, mx_noise_float, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

const tau = 2 * Math.PI

/** Pleated, silvery-green gauze whose pale wisps come to the surface as the print is viewed from the side. */
export default class SpiritGauzeCanvasMaterial extends CanvasMaterial {
  override readonly description = 'A translucent-looking gauze with mint-silver wisps that emerge under a grazing view.'
  override readonly strength = 0.57
  override readonly title = 'Spirit gauze'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: 'wisps brighten as the viewer moves toward the side of the print',
      },
      {
        base: 'distance',
        description: 'silk filaments fade before they alias; the wider folds remain',
      },
      {
        base: 'light',
        description: 'silvery green sheen crests on folded gauze over a satin surface',
      },
      {
        base: 'texture',
        description: 'pale folds show through the ink, mainly in the darks; RGB remains in place',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {image, luminance, position, view}: CanvasSurface) {
    const draft = mx_noise_float(position.mul(vec2(4.5, 3.1))).mul(0.14).toVar()
    const drape = vec2(position.x.add(draft).add(position.y.mul(0.17)), position.y).toVar()
    const fold = mx_noise_float(drape.mul(vec2(13.2, 3.7))).smoothstep(-0.18, 0.47).toVar()
    const loose = mx_noise_float(drape.mul(vec2(38, 6.1)).add(17)).smoothstep(-0.13, 0.52).toVar()
    const wisp = fold.pow2().mul(loose.mul(0.81).add(0.19)).add(loose.pow(3).mul(0.26)).clamp().toVar()
    const thread = drape.x.div(0.0044).toVar()
    const fiber = thread.mul(tau).cos().mul(thread.fwidth().smoothstep(0.18, 0.45).oneMinus()).toVar()
    const grazing = view.z.smoothstep(0.19, 0.94).oneMinus()
    const veil = wisp.mul(grazing.mul(0.83).add(0.09)).mul(luminance.clamp().mul(-0.55).add(1)).toVar()
    material.colorNode = mix(image, vec3(0.45, 0.72, 0.62), veil.mul(0.46))
    material.emissiveNode = vec3(0.09, 0.34, 0.24).mul(veil.mul(0.22))
    material.normalNode = heightNormal(fold.mul(0.00082).add(fiber.mul(wisp.mul(0.0001))))
    material.roughnessNode = wisp.mul(-0.24).add(0.71)
    material.sheenNode = vec3(0.58, 0.89, 0.74).mul(wisp.mul(grazing.mul(0.56).add(0.32)).add(0.065))
    material.sheenRoughness = 0.36
  }
}
