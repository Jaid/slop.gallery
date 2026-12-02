import hsl from 'okhsl'
import {color, float, max, min, mix, mx_noise_float, positionWorld, vec2, vec3} from 'three/tsl'

import {insideBy, visibleDetail} from '../filters.ts'
import GroutedFloorMaterial from './base/GroutedFloorMaterial.ts'
import {cellRandom, floorJoint} from './grout.ts'
import {floorPlane, tileAt} from './layout.ts'

/** Pigmented cement tiles: indigo eight-point stars, rust diamonds and circles formed by the four corners. */
export default class EncausticStarFloorMaterial extends GroutedFloorMaterial {
  constructor(origin: readonly [number, number], reflections = true) {
    const tile = 0.28
    const {pixel, point} = floorPlane(origin)
    const {id: cell, edge, local} = tileAt(point, tile)
    const joint = floorJoint(edge, pixel, 0.0018).toVar('cementJoint')
    const q = local.abs()
    // Union of a square and a 45° diamond. Its eight points stay crisp without a texture seam.
    const starDistance = min(max(q.x, q.y).sub(tile * 0.175), q.x.add(q.y).sub(tile * 0.255).mul(Math.SQRT1_2))
    const star = insideBy(starDistance, pixel)
    const starBorder = insideBy(starDistance.sub(tile * 0.026), pixel)
    const heart = insideBy(q.x.add(q.y).sub(tile * 0.092).mul(Math.SQRT1_2), pixel)
    const corners = vec2(float(tile / 2).sub(q.x), float(tile / 2).sub(q.y)).length()
    const cornerRing = insideBy(corners.sub(tile * 0.16), pixel)
    const cornerCore = insideBy(corners.sub(tile * 0.115), pixel)
    const cream = color(hsl.integer(82, 19, 81))
    const blue = color(hsl.integer(250, 35, 31))
    const rust = color(hsl.integer(37, 47, 50))
    const field = mix(cream, blue, cornerRing)
    const circles = mix(field, rust, cornerCore)
    const motif = mix(mix(mix(circles, rust, starBorder), blue, star), rust, heart)
    const tone = cellRandom(cell, 1).sub(0.5).mul(0.1).add(1)
    const dust = mx_noise_float(vec3(positionWorld.xz.mul(18), 9)).mul(0.07).mul(visibleDetail(pixel, 0.03)).add(1)
    const edgeRelief = edge.smoothstep(0.001, 0.006).mul(0.0007).mul(visibleDetail(pixel, 0.014))
    super({
      color: mix(motif.mul(tone).mul(dust), color(hsl.integer(77, 13, 48)), joint).toVec3(),
      height: edgeRelief,
      joint,
      roughness: float(0.67).add(joint.mul(0.16)),
    }, {
      body: hsl.integer(77, 16, 65),
      grazingStrength: 0.12,
      loss: 3.5,
      name: 'Encaustic star cement',
      reflections,
      roughness: 0.67,
      strength: 0.015,
    })
  }
}
