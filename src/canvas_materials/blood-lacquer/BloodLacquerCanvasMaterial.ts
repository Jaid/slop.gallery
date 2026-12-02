import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mx_noise_float, mx_worley_noise_vec2, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

/** An oxblood lacquer splitting along branching capillaries. The wet shoulders catch the light; the clotted seams swallow it. */
export default class BloodLacquerCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Oxblood lacquer with torn capillaries, dark clotted seams and wet crimson shoulders.'
  override readonly strength = 0.64
  override readonly title = 'Blood lacquer'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'thin seams and their relief taper away before they alias, leaving a broad stain',
      },
      {
        base: 'light',
        description: 'a broken resin coat: soft where it has dried, glossy where it is wet',
      },
      {
        base: 'texture',
        description: 'RGB under bruised red stains; the lacquer doesn’t split or displace the print',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, position}: CanvasSurface) {
    const bend = vec2(mx_noise_float(position.mul(9)), mx_noise_float(position.mul(12).add(49)))
    const skew = vec2(position.x.add(position.y.mul(0.31)), position.y.sub(position.x.mul(0.31)))
    const warped = skew.mul(vec2(7.5, 4.9)).add(bend.mul(0.63)).toVar()
    const cells = mx_worley_noise_vec2(warped).toVar()
    // F2 – F1 is nearly zero where cells meet. Dry patches interrupt the seams,
    // and a second, finer network puts branches out only into the larger tears.
    const seam = cells.y.sub(cells.x).toVar()
    const spread = mx_noise_float(position.mul(vec2(6.7, 9.3))).smoothstep(-0.16, 0.42).toVar()
    const core = seam.smoothstep(0.003, spread.mul(0.047).add(0.009)).oneMinus().toVar()
    const detail = fine(0.008).toVar()
    const bleed = seam.smoothstep(0.015, spread.mul(0.14).add(0.043)).oneMinus().mul(spread).toVar()
    const branches = mx_worley_noise_vec2(warped.mul(2.6).add(vec2(5.9, 1.6))).toVar()
    const capillaries = branches.y.sub(branches.x).smoothstep(0.006, 0.065).oneMinus().mul(bleed).mul(fine(0.005))
    const clot = core.mul(spread).mul(detail).max(capillaries).toVar()
    const wet = core.oneMinus().mul(detail).add(detail.oneMinus().mul(0.65)).mul(bleed).toVar()
    const normal = heightNormal(bleed.mul(0.0014).sub(clot.mul(0.0011)))
    material.colorNode = image.mul(bleed.mul(-0.23).sub(clot.mul(0.32)).add(1)).add(vec3(0.196, 0.008, 0.007).mul(wet.add(clot.mul(0.21))))
    material.normalNode = normal
    material.roughnessNode = wet.mul(-0.49).add(0.72)
    material.specularColorNode = vec3(1).sub(vec3(0, 0.59, 0.67).mul(wet))
    material.clearcoatNode = wet.mul(0.81).add(0.09)
    material.clearcoatNormalNode = normal
    material.clearcoatRoughnessNode = wet.mul(-0.3).add(0.44)
  }
}
