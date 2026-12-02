import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mix, mx_cell_noise_vec3, mx_noise_float, uv, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

const pitch = 0.093

/** An amber wax casting: rounded candle drips set over a softly rippled, translucent skin. */
export default class LanternWaxCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Lantern-colored wax poured over the print, with glossy hanging drips and amber beads where the wax cooled.'
  override readonly strength = 0.49
  override readonly title = 'Lantern wax'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'the narrowest rivulets and their relief soften with distance',
      },
      {
        base: 'light',
        description: 'satin wax with warmer reflections on the raised drips and their rounded tips',
      },
      {
        base: 'texture',
        description: 'RGB under the wax, with stronger amber absorption where it pooled',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {footprint, image, position, uvPerMeter}: CanvasSurface) {
    const flow = mx_noise_float(position.mul(vec2(8, 3.4))).toVar()
    const ripples = mx_noise_float(position.mul(vec2(26, 5.2))).toVar()
    const lane = position.x.add(flow.mul(0.018)).div(pitch).toVar()
    const cell = lane.round().toVar()
    const pour = mx_cell_noise_vec3(vec3(cell, 17, 0)).toVar()
    const across = lane.sub(cell).mul(pitch).sub(pour.x.sub(0.5).mul(0.02)).toVar()
    const down = uv().y.oneMinus().div(uvPerMeter.y)
    const length = pour.y.pow(1.75).mul(0.46).add(0.075).div(uvPerMeter.y).min(0.46)
    const pastTip = down.sub(length).toVar()
    const bead = pastTip.div(0.02).pow2().negate().exp().toVar()
    const radius = pour.z.mul(0.011).add(0.0075).mul(bead.mul(0.69).add(1)).toVar()
    const fromDrip = vec2(across, pastTip.max(0)).length().div(radius).toVar()
    const detail = footprint.div(radius.mul(2)).smoothstep(0.2, 0.52).oneMinus()
    const wax = fromDrip.smoothstep(0.03, 1).oneMinus().mul(detail).toVar()
    // A continuous wax shoulder along the top joins the individual runs. The
    // flatter part between runs has the broad undulations of cooled wax too.
    const shoulder = down.sub(flow.mul(0.043)).sub(ripples.mul(0.021)).smoothstep(0.004, 0.084).oneMinus()
    const pooled = wax.mul(bead.mul(0.31).add(0.69)).max(shoulder.mul(0.8)).toVar()
    const casting = flow.mul(0.0022).add(ripples.mul(0.0012))
    const normal = heightNormal(pooled.mul(0.0038).add(casting))
    material.colorNode = mix(image.mul(vec3(1, 0.97, 0.87)), vec3(0.65, 0.25, 0.054), pooled.mul(0.43))
    material.normalNode = normal
    material.roughnessNode = pooled.mul(-0.35).add(0.61)
    material.specularColor.set(0xFF_CD_92)
    material.clearcoatNode = pooled.mul(0.54).add(0.18)
    material.clearcoatNormalNode = normal
    material.clearcoatRoughnessNode = pooled.mul(-0.16).add(0.32)
  }
}
