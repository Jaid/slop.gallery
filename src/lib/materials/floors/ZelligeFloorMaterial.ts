import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, positionWorld, vec2, vec3} from 'three/tsl'

import {visibleDetail} from '../filters.ts'
import FloorFinishMaterial from './FloorFinishMaterial.ts'
import {cellRandom, floorFootprint, floorJoint, squareGrid} from './grid.ts'

/** Small hand-cut sea-green tiles, their translucent glaze pooling toward the edges. */
export default class ZelligeFloorMaterial extends FloorFinishMaterial {
  constructor(origin: readonly [number, number], reflections = true) {
    const p = positionWorld.xz
    const pixel = floorFootprint()
    // Warp the grid continuously, not per tile: both sides of each imperfect joint still meet.
    const warp = vec2(mx_noise_float(vec3(p.mul(4), 3)), mx_noise_float(vec3(p.mul(4), 17))).mul(0.0035)
    const {cell, edge, local} = squareGrid(0.13, origin, p.add(warp))
    const joint = floorJoint(edge, pixel, 0.002).toVar('zelligeJoint')
    const tone = cellRandom(cell, 1)
    const glaze = mx_noise_float(vec3(p.mul(22), tone.mul(50)))
    const speckle = mx_noise_float(vec3(p.mul(70), tone.mul(70))).mul(visibleDetail(pixel, 0.018))
    const pooled = edge.smoothstep(0.002, 0.02).oneMinus().mul(visibleDetail(pixel, 0.025))
    const tile = mix(color(hsl.integer(188, 43, 28)), color(hsl.integer(173, 37, 61)), tone.mul(0.75).add(0.1))
      .mul(glaze.mul(0.13).add(speckle.mul(0.04)).add(pooled.mul(-0.13)).add(1))
    // A slightly uneven glaze bends a reflected lamp rather than appearing perfectly machine-flat.
    const ripple = mx_noise_float(vec3(local.mul(18), tone.mul(40))).mul(0.00028).mul(visibleDetail(pixel, 0.04))
    const edgeRelief = edge.smoothstep(0.001, 0.007).mul(0.001).mul(visibleDetail(pixel, 0.016))
    const tilt = local.x.mul(cellRandom(cell, 2).sub(0.5)).add(local.y.mul(cellRandom(cell, 3).sub(0.5))).mul(0.015).mul(edge.smoothstep(0, 0.008))
    super({
      color: mix(tile, color(hsl.integer(75, 10, 55)), joint).toVec3(),
      height: edgeRelief.add(ripple.mul(joint.oneMinus())).add(tilt),
      joint,
      roughness: float(reflections ? 0.2 : 0.42).add(pooled.mul(0.08)).add(joint.mul(0.4)),
    }, {
      body: hsl.integer(38, 41, 44),
      grazingStrength: 0.38,
      loss: 1.5,
      name: 'Sea-green zellige',
      reflections,
      roughness: 0.24,
      strength: 0.12,
    })
  }
}
