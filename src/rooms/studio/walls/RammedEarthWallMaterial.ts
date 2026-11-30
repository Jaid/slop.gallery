import {color, float, hash, mix, mx_noise_float, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {cellSeed, cellTone, wallField} from './field.ts'

/** Ochre and red clay compacted in lifts. Fines settle in laminations with little stones embedded between them. */
export default class RammedEarthWallMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({envMapIntensity: 0.22})
    const {pixel, point} = wallField()
    const clay = mx_noise_float(point.mul(vec2(1.2, 2.8)).add(31)).toVar('earthClay')
    const sediment = mx_noise_float(point.mul(vec2(3.4, 11)).add(9)).toVar('earthSediment')
    // Each tamped load was spread out by shovel. The band boundaries wander slowly along their length.
    const course = 0.32
    const y = point.y.add(clay.mul(0.028)).add(sediment.mul(0.008)).toVar('earthCourseHeight')
    const lift = y.div(course).toVar('earthLift')
    const center = lift.add(0.5).floor().toVar('earthCourse')
    const fromBed = lift.sub(center).mul(course).toVar('earthFromBed')
    const visibleLift = visibleDetail(pixel, course)
    const load = mix(cellTone(center.add(199)), cellTone(center.add(200)), fromBed.smoothstep(pixel.mul(-0.6).sub(0.0015), pixel.mul(0.6).add(0.0015))).mul(visibleLift)
    // A dense lip at the top of one load followed by a darker, finer seam beneath the next.
    const lip = fromBed.add(0.018).abs().smoothstep(0.002, 0.025).oneMinus().mul(visibleLift)
    const packed = fromBed.abs().smoothstep(0.002, pixel.mul(0.6).add(0.012)).oneMinus().mul(visibleLift).toVar('earthBed')
    const laminations = mx_noise_float(vec2(point.x.mul(2.5), y.mul(55))).mul(visibleDetail(pixel, 0.027)).toVar('earthLaminations')
    const sand = mx_noise_float(point.mul(276).add(69)).mul(visibleDetail(pixel, 0.006)).toVar('earthSand')
    // Subangular grit in irregular sizes, with the coarsest fragments clustered in pockets.
    const cell = point.div(0.014).toVar('earthGritGrid')
    const key = cellSeed(cell.floor(), 977).toVar('earthGritKey')
    // Keep each fragment and its filter footprint inside its own cell.
    const chip = cell.fract().sub(0.5).sub(vec2(cellTone(key, 71), cellTone(key, 148)).mul(0.44)).toVar('earthChip')
    const turn = cellTone(key, 53).mul(1.5)
    const facet = chip.x.add(chip.y.mul(turn)).abs().max(chip.y.sub(chip.x.mul(turn)).abs().mul(1.35))
    const size = hash(key.add(320)).pow(2).mul(0.105).add(0.035)
    const grit = insideBy(facet.sub(size).mul(0.014), pixel).mul(sediment.add(cellTone(key, 63).mul(1.8)).smoothstep(0.3, 0.7)).mul(visibleDetail(pixel, 0.004)).toVar('earthGrit')
    const pigment = clay.mul(0.17).add(sediment.mul(0.18)).add(load.mul(0.68)).add(laminations.mul(0.45)).add(lip.mul(0.15)).add(0.55).clamp(0, 1)
    const strata = mix(color(0x91_4D_32), color(0xD6_B8_88), pigment)
    const aggregate = mix(color(0x69_51_3F), color(0xDC_C5_A6), hash(key.add(432)))
    this.colorNode = mix(strata.mul(packed.mul(-0.17).add(sand.mul(0.34)).add(1)), aggregate, grit.mul(0.66))
    this.roughnessNode = float(0.94).sub(lip.mul(0.06)).sub(grit.mul(0.13)).add(sand.mul(0.05)).min(1)
    this.normalNode = heightNormal(sediment.mul(0.0008).add(laminations.mul(0.0009)).add(sand.mul(0.00041)).add(grit.mul(0.00048)).sub(packed.mul(0.00043)))
  }
}
