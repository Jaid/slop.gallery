import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, positionWorld, vec3} from 'three/tsl'

import {visibleDetail} from '../filters.ts'
import FloorFinishMaterial from './FloorFinishMaterial.ts'
import {cellRandom, floorFootprint, floorJoint, hexGrid} from './grid.ts'

/** Handmade, unglazed hexagonal cotto, with lime mortar and softly worn edges. */
export default class CottoFloorMaterial extends FloorFinishMaterial {
  constructor(reflections = true) {
    const {cell, edge} = hexGrid(positionWorld.xz, 0.24)
    const pixel = floorFootprint()
    const joint = floorJoint(edge, pixel, 0.0035).toVar('cottoJoint')
    const tone = cellRandom(cell, 1)
    const cloud = mx_noise_float(vec3(positionWorld.xz.mul(5), tone.mul(23)))
    const clay = mx_noise_float(vec3(positionWorld.xz.mul(38), tone.mul(60))).mul(visibleDetail(pixel, 0.025))
    const fired = mix(color(hsl.integer(36, 54, 39)), color(hsl.integer(52, 49, 61)), tone.mul(0.7).add(0.1)).mul(cloud.mul(0.16).add(clay.mul(0.065)).add(1))
    const worn = edge.smoothstep(0.002, 0.012).mul(0.0015).mul(visibleDetail(pixel, 0.025))
    super({
      color: mix(fired, color(hsl.integer(72, 13, 55)), joint).toVec3(),
      height: worn.add(clay.mul(0.00025)),
      joint,
      roughness: float(0.78).add(tone.mul(0.08)).add(joint.mul(0.05)),
    }, {
      body: hsl.integer(39, 45, 40),
      grazingStrength: 0.1,
      loss: 4,
      name: 'Hexagonal cotto',
      reflections,
      roughness: 0.8,
      strength: 0.01,
    })
  }
}
