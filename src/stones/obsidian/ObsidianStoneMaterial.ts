import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, max, mix, mx_noise_float, mx_noise_vec3, positionGeometry, rotate, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'
import {getStudioEnvironment} from '#src/lib/materials/studioEnvironment.ts'

import {inclusion, stoneFootprint} from '../lib/stoneDetail.ts'

const spacing = 0.175
/** A cristobalite spray in lattice units. Sampling on the unit sphere varies the needles around the nucleus, not along their length. */
function spray(offset: Node<'vec3'>, radius: Node<'float'>, seed: Node<'vec3'>, pixel: Node<'float'>) {
  const distance = offset.length()
  const direction = offset.div(distance.max(0.008))
  const rays = mx_noise_float(direction.mul(3.6).add(seed)).smoothstep(-0.55, 0.55)
  const fiber = mx_noise_float(direction.mul(12).add(seed)).mul(visibleDetail(pixel, 0.003))
  const tip = rays.mul(0.38).add(0.59).add(fiber.mul(0.03)).clamp(0, 1).mul(radius)
  const cover = insideBy(distance.sub(tip).mul(spacing), pixel.max(0.0016))
  const core = distance.div(radius).smoothstep(0.13, 0.7).oneMinus()
  return cover.mul(rays.mul(0.31).add(core.mul(0.32)).add(fiber.mul(0.1)).add(0.37))
}

/** Snowflake obsidian: smoky volcanic glass interrupted by pale, radially crystallized spherulites. Cutting their centers exposes flowers; grazing their sides exposes only a tuft. */
export default class ObsidianStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      envMap: getStudioEnvironment(),
      envMapIntensity: 0.78,
      roughness: 0.105,
    })
    this.name = 'Snowflake obsidian'
    const p = positionGeometry
    const pixel = stoneFootprint()
    const flow = p.y.add(p.x.mul(0.32)).add(mx_noise_float(p.mul(1.5)).mul(0.17))
    const smoke = mx_noise_float(vec3(flow.mul(12), p.x.mul(1.5), p.z)).smoothstep(-0.45, 0.6)
    const glass = mix(color(hsl.integer(290, 12, 10)), color(hsl.integer(301, 14, 25)), smoke.mul(0.73))
    const lattice = rotate(p, vec3(0.43, 0.72, 0.36)).div(spacing).add(mx_noise_vec3(p.mul(2.6)).mul(0.75))
    const {offset, random} = inclusion(lattice, 0.32)
    // Dense drifts and clear streaks follow the lava flow. A smaller spray grows at the side of the main one, still entirely within the same cell (0.18 + 0.15 < 0.34).
    const drift = mx_noise_float(vec3(flow.mul(3), p.x.mul(1.6), p.z.mul(1.6)).add(8)).smoothstep(-0.46, 0.3)
    const radius = random.x.mul(0.205).add(0.132).mul(drift.mul(0.8).add(0.2))
    const crystal = spray(offset, radius, random.mul(19), pixel)
    const satellite = spray(offset.sub(random.sub(0.5).mul(0.2)), radius.mul(0.44), random.mul(7), pixel)
    const flakes = mix(drift.mul(0.027), max(crystal, satellite), visibleDetail(pixel, 0.046))
    this.colorNode = mix(glass, color(hsl.integer(251, 12, 84)), flakes)
    this.roughnessNode = float(0.08).add(smoke.mul(0.04)).add(flakes.mul(0.16))
    this.normalNode = heightNormal(flakes.mul(0.00006).add(mx_noise_float(p.mul(13)).mul(0.000075)))
  }
}
