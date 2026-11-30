import {color, float, max, mix, mx_noise_float, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {bond, cellSeed, cellTone, wallField} from './field.ts'

/** Folded copper sheet: tall standing seams, streaks of verdigris and reddish metal left on the raised folds. */
export default class PatinatedCopperWallMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({envMapIntensity: 0.75})
    const {pixel, point} = wallField()
    const width = 0.81
    const height = 1.37
    const {cell, local} = bond(point, width, height, 'columns')
    const key = cellSeed(cell, 71)
    const sheet = cellTone(key).toVar('copperSheet')
    const upright = float(width / 2).sub(local.x.abs()).toVar('copperUpright')
    const cross = float(height / 2).sub(local.y.abs())
    // Standing folds run continuously. Flat transverse laps end at the standing folds.
    const fold = upright.smoothstep(0.004, 0.022).oneMinus().toVar('copperFold')
    const lap = cross.smoothstep(0.003, 0.011).oneMinus().mul(fold.oneMinus())
    const joints = max(insideBy(upright.sub(0.0017), pixel), insideBy(cross.sub(0.0015), pixel).mul(fold.oneMinus()))
    // Each sheet ages differently, from runoff below its laps to broad fields of dry carbonate.
    const weather = local.add(vec2(sheet, cellTone(key, 113)).mul(19)).toVar('copperWeather')
    const clouds = mx_noise_float(weather.mul(vec2(5.2, 4.3))).toVar('copperClouds')
    const runs = mx_noise_float(weather.mul(vec2(34, 1.6))).mul(visibleDetail(pixel, 0.055)).toVar('copperRuns')
    const runoff = runs.mul(0.21).add(0.17).mul(local.y.smoothstep(height / 2 - 0.4, height / 2))
    const edgeWet = upright.add(runs.mul(0.082)).smoothstep(0.016, 0.16).oneMinus().mul(clouds.mul(0.28).add(0.22))
    const crust = mx_noise_float(point.mul(47).add(22)).mul(visibleDetail(pixel, 0.027)).toVar('copperCrust')
    const pits = mx_noise_float(point.mul(138).add(4)).mul(visibleDetail(pixel, 0.009)).toVar('copperPits')
    const oxide = clouds.mul(0.29).add(crust.mul(0.19)).add(sheet.mul(0.24)).add(runoff.add(edgeWet).mul(fold.oneMinus())).add(0.33).toVar('copperOxide')
    const verdigris = oxide.smoothstep(0.39, 0.61).toVar('copperVerdigris')
    const temper = mix(color(0xBD_7E_55), color(0x75_50_3D), oxide.smoothstep(0.17, 0.48))
    const salts = mix(color(0x55_6B_57), color(0x7F_9D_83), oxide.smoothstep(0.47, 0.72))
    const surface = mix(temper, salts, verdigris).mul(crust.mul(verdigris.mul(0.26)).add(pits.mul(0.13)).add(1))
    this.colorNode = mix(surface, color(0x32_29_22), joints.mul(0.87))
    this.metalnessNode = mix(float(0.76), float(0.05), verdigris)
    this.roughnessNode = mix(float(0.42), float(0.9), verdigris).add(pits.mul(0.09)).min(1)
    const seams = fold.mul(0.009).add(lap.mul(0.0035)).sub(joints.mul(0.0016))
    // A directional finish on the exposed metal. The flatter patina scatters light from pits, not waves.
    const brush = mx_noise_float(point.mul(vec2(310, 13))).mul(visibleDetail(pixel, 0.0045))
    const surfaceHeight = brush.mul(0.000095).add(pits.mul(verdigris.mul(0.00027).add(0.00009)))
    this.normalNode = heightNormal(surfaceHeight.add(seams.mul(visibleDetail(pixel, 0.045))))
  }
}
