import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mix, mx_noise_float, uv, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'
import {fernStar, snowflakeShape} from '#src/lib/materials/snowflake.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {cellRoll} from '../lib/cellRoll.ts'

/** Ice flowers grow out of wind-packed rime on the face of the print. */
export default class HoarfrostCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Feathery ice crystals grow through banks of blue-white rime on a clear frozen print.'
  override readonly strength = 0.62
  override readonly title = 'Hoarfrost glass'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'the ice branches and rime grains soften before they fall below a pixel',
      },
      {
        base: 'light',
        description: 'raised, cloudy ice flowers interrupt a smooth frozen glaze',
      },
      {
        base: 'texture',
        description: 'RGB through cool ice, with pale rime most visible over dark ink',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, footprint, image, luminance, position, uvPerMeter}: CanvasSurface) {
    const wind = position.mul(vec2(5, 12)).add(vec2(position.y.mul(2.5), 0))
    const at = uv()
    const edges = at.min(at.oneMinus()).div(uvPerMeter)
    const rim = edges.x.min(edges.y).add(mx_noise_float(wind).mul(0.07)).smoothstep(0.012, 0.18).oneMinus()
    const drift = mx_noise_float(wind).add(mx_noise_float(wind.mul(2.3)).mul(0.35)).smoothstep(-0.02, 0.52)
    const bank = drift.mul(0.52).add(rim.mul(0.68)).clamp().toVar('frostBank')
    // Stagger the rows. A crystal and its antialiased edge stay inside their own cell.
    const grid = position.mul(13)
    const staggered = grid.add(vec2(grid.y.floor().mod(2).mul(0.5), 0))
    const cell = staggered.floor()
    const center = vec2(cellRoll(cell, 11), cellRoll(cell, 12)).mul(0.22).add(0.39)
    const radius = cellRoll(cell, 13).mul(0.14).add(0.16)
    const point = staggered.fract().sub(center).div(radius)
    const angle = cellRoll(cell, 14).mul(Math.PI / 3)
    const turned = vec2(point.dot(vec2(angle.cos(), angle.sin())), point.dot(vec2(angle.sin().negate(), angle.cos())))
    const crystal = snowflakeShape(turned.mul(vec2(1.09, cellRoll(cell, 16).mul(0.48).add(0.97))), fernStar)
    const pixel = footprint.mul(13).div(radius).clamp(0.012, 0.15)
    const flower = crystal.inside.div(pixel).add(0.5).clamp().mul(fine(0.014)).mul(cellRoll(cell, 15).smoothstep(0.22, 0.74)).mul(bank.smoothstep(0.02, 0.63)).toVar('iceFlower')
    const grain = mx_noise_float(position.mul(310)).mul(fine(0.004))
    const rime = bank.mul(grain.mul(0.36).add(0.19)).add(flower.mul(0.69)).clamp().toVar('iceRime')
    const glaze = image.mul(vec3(0.89, 0.98, 1.06))
    material.colorNode = mix(glaze, vec3(0.66, 0.83, 0.95), rime.mul(luminance.mul(-0.42).add(0.93)))
    material.normalNode = heightNormal(flower.mul(crystal.ridge.mul(0.00055).add(0.00055)).add(grain.mul(bank).mul(0.0004)).add(bank.mul(0.002)))
    material.roughnessNode = rime.mul(0.65).add(0.23)
    material.clearcoatNode = rime.oneMinus().mul(0.36)
    material.clearcoatRoughness = 0.17
  }
}
