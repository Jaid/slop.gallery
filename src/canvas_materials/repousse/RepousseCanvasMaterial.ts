import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {float, luminance, mix, mx_cell_noise_vec3, mx_noise_float, texture, uv, vec2, vec3} from 'three/tsl'

import {slopeNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'

const punch = 0.023
/** radius in meters over which a chased edge turns, and height of the brightest copper above a recess */
const shoulder = 0.004
const lift = 0.0065

export default class RepousseCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Copper repoussé: the lights of the picture are driven up from behind a copper sheet, burnished bright above pools of turquoise patina.'
  override readonly strength = 0.84
  override readonly title = 'Copper repoussé'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `hammer marks flatten at ${fades(punch, this.scale)}; chased slopes sample across at least a pixel`,
      },
      {
        base: 'light',
        description: 'bright worked copper reflects the room, broken up by shallow round hammer blows; oxidized recesses are rough and dull',
      },
      {
        base: 'texture',
        description: `luminance lifts the copper up to ${millimeters(lift * this.scale)}, with shoulders rounded over ${millimeters(shoulder * this.scale)}; oxidation collects in the darks`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, luminance: tone, map, position, uvPerMeter}: CanvasSurface) {
    const patch = uvPerMeter.mul(shoulder * this.scale).max(uv().fwidth())
    const dx = vec2(patch.x, 0)
    const dy = vec2(0, patch.y)
    const raised = (offset: Node<'vec2'>) => luminance(texture(map, uv().add(offset).clamp()).grad(dx, dy).rgb).sqrt()
    const slope = vec2(raised(dx).sub(raised(dx.negate())), raised(dy).sub(raised(dy.negate()))).mul(uvPerMeter).div(patch).mul(lift * this.scale / 2)
    // A round planishing hammer leaves a shallow cup. Each strike fits its cell and meets the undented sheet with zero slope.
    const blows = position.div(punch)
    const row = blows.y.floor()
    const grid = vec2(blows.x.add(row.mul(0.5)), blows.y)
    const strike = mx_cell_noise_vec3(vec3(grid.floor(), 0))
    const local = grid.fract().sub(0.5).sub(strike.xy.sub(0.5).mul(0.2)).div(0.4)
    const cup = local.dot(local).oneMinus().max(0)
    const dentSlope = local.mul(cup).mul(strike.z.mul(0.65).add(0.35)).mul(fine(punch)).mul(0.31)
    const mottling = mx_noise_float(position.mul(37)).mul(fine(1 / 37))
    const value = tone.sqrt()
    const patina = value.add(mottling.mul(0.14)).smoothstep(0.07, 0.48).oneMinus()
    const copper = vec3(0.93, 0.44, 0.22).mul(tone.mul(0.86).add(0.12))
    const oxide = mix(vec3(0.006, 0.021, 0.018), vec3(0.03, 0.13, 0.1), mottling.mul(0.8).add(0.5).clamp())
    material.colorNode = mix(copper, oxide, patina)
    material.normalNode = slopeNormal(slope.add(dentSlope))
    material.metalnessNode = patina.mul(-0.58).add(0.7)
    material.roughnessNode = mix(float(0.43), float(0.83), patina)
  }
}
