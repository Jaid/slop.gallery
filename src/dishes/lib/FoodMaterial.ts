import {attribute, float, max, mx_noise_float, positionLocal} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import {studioEnvironment} from '#src/lib/materials/studio.ts'

/** A bead of honey, freckled fruit skin and blistered choux have very different highlights even in the same mesh. */
export default class FoodMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      envMap: studioEnvironment,
      envMapIntensity: 0.46,
    })
    this.name = 'Banquet food'
    const pigment = attribute<'vec4'>('foodFinish', 'vec4')
    const dry = pigment.w.smoothstep(0.18, 0.76)
    const p = positionLocal
    const footprint = max(p.x.fwidth(), max(p.y.fwidth(), p.z.fwidth()))
    const crust = mx_noise_float(p.mul(175)).mul(visibleDetail(footprint, 0.006))
    const pore = mx_noise_float(p.mul(860)).mul(visibleDetail(footprint, 0.0012))
    const freckles = pore.smoothstep(0.23, 0.52)
    this.colorNode = pigment.rgb.mul(float(1).add(crust.mul(0.5).sub(freckles.mul(0.78)).mul(dry)))
    this.normalNode = heightNormal(crust.mul(0.0013).add(pore.mul(0.00033)).mul(dry))
    this.roughnessNode = pigment.w.add(pore.mul(0.12).mul(dry)).clamp(0.08, 1)
  }
}
