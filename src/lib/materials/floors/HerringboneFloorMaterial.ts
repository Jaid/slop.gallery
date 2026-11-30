import hsl from 'okhsl'
import {color, exp, float, mix, mx_noise_float, positionWorld, select, vec2, vec3} from 'three/tsl'

import {visibleDetail} from '../filters.ts'
import FloorFinishMaterial from './FloorFinishMaterial.ts'
import {cellRandom, floorFootprint, floorJoint, herringboneGrid} from './grid.ts'

/** Four-to-one walnut blocks fitted at right angles, with the grain following each individual block. */
export default class HerringboneFloorMaterial extends FloorFinishMaterial {
  constructor(reflections = true) {
    const {across, along, edge, id} = herringboneGrid(positionWorld.xz, 0.13)
    const pixel = floorFootprint()
    const joint = floorJoint(edge, pixel, 0.0012).toVar('parquetJoint')
    const tone = cellRandom(id, 1)
    const figure = mx_noise_float(vec3(along.mul(2.3), across.mul(9), tone.mul(37)))
    const wave = mx_noise_float(vec3(along.mul(1.8), across.mul(4), tone.mul(70)))
    const fineWave = mx_noise_float(vec3(along.mul(6), across.mul(20), tone.mul(35)))
    const knotCenter = vec2(cellRandom(id, 2).mul(0.38).add(0.07), cellRandom(id, 3).mul(0.07).add(0.03))
    const knotDistance = vec2(along, across).sub(knotCenter).mul(vec2(0.5, 1)).length()
    const knotField = exp(knotDistance.div(0.035).pow(2).negate()).mul(select(cellRandom(id, 4).greaterThan(0.82), float(1), float(0)))
    const phase = across.mul(220).add(wave.mul(10)).add(fineWave.mul(1.5)).add(knotField.mul(5)).add(tone.mul(20))
    const rings = mix(phase.sin().mul(0.5).add(0.5).pow(5), float(0.25), phase.fwidth().smoothstep(0.8, 2.4))
    const timber = mix(color(hsl.integer(50, 52, 23)), color(hsl.integer(62, 47, 48)), tone.mul(0.7).add(figure.mul(0.12)).add(0.15))
    const grain = mix(timber, color(hsl.integer(47, 43, 16)), rings.mul(0.32).add(knotField.mul(0.28))).mul(figure.mul(0.12).add(1))
    const patina = mx_noise_float(vec3(positionWorld.x.mul(0.6), positionWorld.z.mul(0.6), 4)).mul(0.05).add(1)
    const eased = edge.smoothstep(0.001, 0.006).mul(0.001).mul(visibleDetail(pixel, 0.014))
    super({
      color: mix(grain.mul(patina), color(hsl.integer(50, 31, 12)), joint).toVec3(),
      height: eased.sub(rings.mul(0.00004).mul(visibleDetail(pixel, 0.025))).add(along.sub(0.26).mul(tone.sub(0.5)).mul(0.006).mul(edge.smoothstep(0, 0.008))),
      joint,
      roughness: float(reflections ? 0.38 : 0.57).add(tone.mul(0.08)).add(joint.mul(0.25)),
    }, {
      body: hsl.integer(49, 43, 20),
      grazingStrength: 0.28,
      loss: 2.8,
      name: 'Herringbone walnut parquet',
      reflections,
      roughness: 0.45,
      strength: 0.045,
    })
  }
}
