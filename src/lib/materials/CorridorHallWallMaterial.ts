import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, positionWorld, vec3} from 'three/tsl'

import {heightNormal, visibleDetail} from './filters.ts'
import LodgeWoodMaterial from './LodgeWoodMaterial.ts'

export type CorridorHallWallOptions = {
  /** the height of the chair rail’s middle over the floor, where the boards give way to the plaster */
  dado: number
  /** the height of the hall’s floor */
  floorY: number
  /** where the hall’s walls begin and end in world z, north to south; beyond that, in the elbows, the walls keep the Corridor’s boards */
  hall: readonly [north: number, south: number]
}

/**
 * The walls of the Corridor’s long hall, which run along world z: the Corridor’s vertical boards, stained a shade darker, as a wainscot up to the chair rail, and warm lime plaster above it, softly clouded, streaked by the brush and a little grimier toward the chair rail. Beyond the hall, round the elbows, the walls keep the plain boards they share with the rest of the Corridor.
 *
 * Everything is mapped in world space, so it lines both walls alike.
 */
export default class CorridorHallWallMaterial extends LodgeWoodMaterial {
  constructor({dado, floorY, hall: [north, south]}: CorridorHallWallOptions) {
    super()
    const boards = this.colorNode as Node<'vec3'>
    const boardRelief = this.normalNode as Node<'vec3'>
    const height = positionWorld.y.sub(floorY).toVar('hallWallHeight')
    // Blended by masks of 0 and 1 rather than picked by `select`, which three writes as branches that each build the boards again, deriving inside them where neighboring pixels took the other branch.
    const inHall = positionWorld.z.step(north).mul(float(south).step(positionWorld.z)).toVar('hallWallInside')
    const plastered = inHall.mul(height.step(dado)).toVar('hallWallPlastered')
    // The wainscot’s boards take a darker oil stain, so the plaster above them reads as the lighter field.
    const stained = boards.mul(vec3(0.62, 0.56, 0.5))
    const footprint = positionWorld.fwidth().length().toVar('hallWallFootprint')
    // Lime plaster: broad clouds of a warm cream, a fine trowelled grain and a soft shadow of grime gathering above the chair rail.
    const clouds = mx_noise_float(positionWorld.mul(vec3(0.55, 0.9, 0.55))).mul(0.5).add(0.5)
    const blotches = mx_noise_float(positionWorld.mul(vec3(2.3, 3.1, 2.3)).add(7.3)).mul(0.5).add(0.5)
    const grain = mx_noise_float(positionWorld.mul(31)).mul(visibleDetail(footprint, 0.03))
    const grime = height.sub(dado).div(0.55).clamp(0, 1).oneMinus().pow(2)
    // Coats of limewash brushed on up and down, which dried in streaks along the hall.
    const streaks = mx_noise_float(vec3(positionWorld.z.mul(5.5), height.mul(0.35), positionWorld.x.mul(0.5).add(3.1))).mul(0.5).add(0.5)
    const plaster = mix(color(hsl.integer(68, 36, 62)), color(hsl.integer(79, 36, 81)), clouds.mul(0.55).add(blotches.mul(0.25)).add(streaks.mul(0.2))).mul(grain.mul(0.03).add(1)).mul(grime.mul(-0.2).add(1))
    this.colorNode = mix(mix(boards, stained, inHall), plaster, plastered)
    this.roughnessNode = mix(float(0.78), float(0.93).sub(blotches.mul(0.05)), plastered)
    const plasterRelief = heightNormal(clouds.mul(0.0007).add(grain.mul(0.00012)))
    this.normalNode = mix(boardRelief, plasterRelief, plastered).normalize()
  }
}
