import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import hsl from 'okhsl'
import {color, luminance, mix, mx_noise_float, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import pigmentPatch from '../lib/pigmentPatch.ts'

export default class LanternCutCanvasMaterial extends CanvasMaterial {
  override readonly description = 'A jack-o’-lantern lithophane: shadows keep their dark rind, midtones are pared into the amber flesh and pinpoints of candlelight shine through the deepest cuts.'
  override readonly strength = 0.65
  override readonly title = 'Lantern carving'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'the thin paring marks disappear first; the carving follows tones averaged over at least 4 mm',
      },
      {
        base: 'light',
        description: 'polished ribs and matte cut flesh in the room’s light, candlelight through the thinnest walls',
      },
      {
        base: 'texture',
        description: 'the picture itself is the stencil: brighter pigment calls for deeper cuts',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    const {fine, image, position} = surface
    const tone = luminance(pigmentPatch(surface, 0.004).rgb).sqrt()
    const pared = tone.smoothstep(0.19, 0.31)
    const hollow = tone.smoothstep(0.34, 0.4)
    const pierced = tone.smoothstep(0.59, 0.64)
    const amber = color(hsl.integer(49, 96, 65))
    const light = color(hsl.integer(81, 92, 83))
    const lengthwise = position.x.add(mx_noise_float(position.mul(3.2)).mul(0.029))
    const furrow = lengthwise.mul(2 * Math.PI / 0.12).cos().mul(0.5).add(0.5).pow(6).mul(fine(0.027))
    // Under the peeled skin the gouge has left shallow, curved tool marks, lost where it went all the way through.
    const scoring = mx_noise_float(vec2(lengthwise.mul(227).add(tone.mul(6)), position.y.mul(37))).mul(fine(0.0045))
    const wall = pared.mul(pierced.oneMinus())
    const height = furrow.mul(-0.004).mul(pared.oneMinus()).add(wall.mul(scoring).mul(0.0012)).sub(pared.mul(0.0018)).sub(hollow.mul(0.003)).sub(pierced.mul(0.0035))
    const rind = image.mul(vec3(0.96, 0.74, 0.52)).add(vec3(0.032, 0.007, 0.001).mul(furrow.oneMinus()))
    const flesh = mix(image, amber.mul(tone.mul(0.76).add(0.12)), 0.66).mul(scoring.mul(wall).mul(0.16).add(0.87))
    material.colorNode = mix(rind, flesh, pared)
    const transmitted = hollow.mul(0.13).add(pierced.mul(0.48)).mul(tone.mul(-0.4).add(1))
    material.emissiveNode = amber.mul(wall.mul(tone).mul(0.31)).add(light.mul(transmitted))
    material.normalNode = heightNormal(height)
    material.roughnessNode = pared.mul(0.37).add(0.39)
    material.clearcoatNode = pared.oneMinus().mul(0.23)
    material.clearcoatRoughness = 0.3
  }
}
