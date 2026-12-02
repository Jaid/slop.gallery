import type {BubbleCut} from './VesicleLightingModel.ts'

import hsl from 'okhsl'
import {cameraWorldMatrix, color, float, mat3, mix, modelWorldMatrixInverse, mx_noise_float, mx_noise_vec3, normalGeometry, positionGeometry, positionViewDirection, transformNormalToView, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {cellRandom} from '../lib/cells.ts'
import {pixelSpan, stoneGrain} from '../lib/solidDetail.ts'
import VesicleLightingModel from './VesicleLightingModel.ts'

/** A honed vesicular basalt. Where a cut opens one of the lava’s gas bubbles, the eye sees into a matte hollow, occasionally lined with iron oxide. No hole changes the silhouette or the collider. */
export default class BasaltStoneMaterial extends MeshStandardNodeMaterial {
  private readonly cut: BubbleCut
  constructor() {
    super({roughness: 0.78})
    this.name = 'Vesicular basalt'
    const p = positionGeometry
    const footprint = pixelSpan()
    const grain = stoneGrain(footprint, 310)
    // In this tilted, compressed flow frame the ellipsoids are spheres; even the biggest fits inside its cell.
    const flow = mat3(15, -4, 9, 3, 32, -3, -6, 5, 18)
    // A little ripple in the lava distorts the rims. Inside one pore, treat the distorted frame as affine.
    const field = flow.mul(p).add(mx_noise_vec3(p.mul(37)).mul(0.07))
    const specimen = cellRandom(field.floor(), 1)
    const flowBed = mx_noise_float(vec3(p.x.mul(1.4), p.y.mul(6).add(p.x.mul(0.8)), p.z.mul(1.2))).smoothstep(-0.55, 0.55)
    const swell = flowBed.mul(0.4).add(0.6)
    const radius = specimen.x.mul(0.24).add(0.12).mul(swell)
    const offset = field.fract().sub(0.5).sub(cellRandom(field.floor()).sub(0.5).mul(float(1).sub(radius.mul(2))))
    const pixel = pixelSpan(field)
    const resolved = visibleDetail(pixel, 0.62)
    const distance = offset.length().sub(radius)
    const mouth = insideBy(distance, pixel).mul(resolved)
    const rim = insideBy(distance.abs().sub(0.021), pixel).mul(visibleDetail(pixel, 0.12))
    // Exit intersection of the sight ray with the bubble’s far wall. Its inward normal, transformed by
    // the transpose of the flow frame, catches the room’s lights on the *inside* of the opening.
    const fromView = flow.mul(mat3(modelWorldMatrixInverse)).mul(mat3(cameraWorldMatrix))
    const ray = fromView.mul(positionViewDirection.negate()).normalize()
    const b = offset.dot(ray)
    const travel = b.pow2().add(radius.pow2()).sub(offset.dot(offset)).max(0).sqrt().sub(b).max(0)
    const back = offset.add(ray.mul(travel))
    const inward = transformNormalToView(flow.transpose().mul(back.negate())).normalize()
    const depth = travel.div(radius.mul(2)).clamp()
    // Fine vesicles and grit in the bridges between the larger openings. The dressed rims catch the light;
    // the unbroken lava has very little color variation of its own.
    const grit = stoneGrain(footprint, 112)
    const small = grit.smoothstep(0.26, 0.45).mul(swell)
    const microlites = mx_noise_float(p.mul(vec3(150, 560, 330))).smoothstep(0.32, 0.61).mul(visibleDetail(footprint, 0.0025))
    const ground = mix(color(hsl.integer(256, 7, 35)), color(hsl.integer(68, 5, 40)), mx_noise_float(p.mul(3.2)).smoothstep(-0.7, 0.7)).mul(grain.mul(0.24).sub(small.mul(0.54)).add(rim.mul(0.18)).add(1))
    const ash = mix(ground, color(hsl.integer(235, 8, 63)), microlites.mul(0.46))
    // Patchy rust on the wall itself: as the eye moves the flakes stay in the recess, not on the plane of the cut.
    const crust = mx_noise_float(back.mul(8).add(specimen.mul(21))).smoothstep(-0.42, 0.44)
    const lined = specimen.y.smoothstep(0.67, 0.91).mul(mix(float(0.5), crust, visibleDetail(pixel, 1 / 8))).mul(0.85)
    const lining = mix(ash, color(hsl.integer(47, 42, 37)), lined).mul(depth.mul(-0.68).add(0.93))
    // About 7.2% vesicles by volume at full swell. Unresolved bubbles darken the groundmass instead of sparkling.
    const distant = swell.pow(3).mul(0.072).mul(resolved.oneMinus())
    this.colorNode = mix(ash, lining, mouth).mul(distant.mul(-0.45).add(1))
    this.roughnessNode = mix(float(0.68).add(grain.mul(0.07)).sub(rim.mul(0.15)).sub(microlites.mul(0.24)), float(0.92), mouth.add(distant))
    this.normalNode = mix(heightNormal(grain.mul(0.00027).sub(small.mul(0.0011)).add(rim.mul(0.00033))), inward, mouth).normalize()
    const plane = flow.inverse().transpose().mul(normalGeometry).normalize()
    this.cut = {
      back,
      depth: offset.sub(back).dot(plane).max(0),
      fromView,
      mouth,
      plane,
      softness: pixel.mul(0.5).clamp(0.008, 0.12),
    }
  }
  override setupLightingModel() {
    return new VesicleLightingModel(this.cut)
  }
}
