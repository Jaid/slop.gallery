import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mix, texture, uv, vec2, vec3} from 'three/tsl'

import {slopeNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'

/** how much ground a single diagonal pull of wool covers, in meters */
const length = 0.012
const width = 0.0052

export default class NeedlepointCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Wool needlepoint: one dye color per stitch, drawn in diagonal rows of twisted yarn over a dark canvas scrim.'
  override readonly strength = 0.87
  override readonly title = 'Wool needlepoint'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `the stitches settle into the color of the wool and scrim at ${fades(width, this.scale)}; the finer ply fades first`,
      },
      {
        base: 'light',
        description: 'rounded backs catch the light; the scrim lies flat between them and the wool has a soft grazing sheen',
      },
      {
        base: 'texture',
        description: `one local average of RGB dyes each ${millimeters(length * this.scale)} length of yarn`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, map, position, uvPerMeter}: CanvasSurface) {
    const along = vec2(Math.SQRT1_2, Math.SQRT1_2)
    const across = vec2(-Math.SQRT1_2, Math.SQRT1_2)
    const row = position.dot(across).div(width)
    const stitch = position.dot(along).div(length).add(row.floor().mul(0.5))
    const u = stitch.fract().mul(2).sub(1)
    const v = row.fract().mul(2).sub(1)
    const detail = fine(width)
    // A stitch takes its dye at its center, not a different color along each strand. Never derive a mip level from the stepped UVs at the join.
    const offset = along.mul(u.mul(length / 2)).add(across.mul(v.mul(width / 2))).mul(this.scale)
    const at = uv().sub(offset.mul(detail).mul(uvPerMeter)).clamp()
    const patch = uvPerMeter.mul(width * this.scale).max(uv().fwidth())
    const dye = texture(map, at).grad(vec2(patch.x, 0), vec2(0, patch.y)).rgb
    // Height is 0.72 mm · max(1 − u⁴ − v², 0)². Both height and slope meet the ground continuously.
    const arch = u.pow2().pow2().add(v.pow2()).oneMinus().max(0)
    const slope = along.mul(u.pow2().mul(u).mul(-16 / length)).add(across.mul(v.mul(-8 / width))).mul(arch).mul(detail).mul(0.00072)
    const ply = u.mul(2.4).add(v.mul(1.3)).mul(2 * Math.PI).cos().mul(fine(width / 3))
    const wool = dye.mul(ply.mul(0.12).add(0.98)).add(0.012)
    const scrim = dye.mul(0.3).add(vec3(0.035, 0.023, 0.018))
    const coverage = mix(0.84, arch.smoothstep(0, 0.13), detail)
    material.colorNode = mix(scrim, wool, coverage)
    material.normalNode = slopeNormal(slope)
    material.roughness = 0.93
    material.sheen = 0.28
    material.sheenColor.setRGB(0.7, 0.61, 0.53)
    material.sheenRoughness = 0.85
  }
}
