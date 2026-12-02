import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {float, mix, mx_cell_noise_vec3, mx_noise_float, rotate, texture, uv, vec2} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

export default class FilbertCanvasMaterial extends CanvasMaterial {
  override readonly description = 'A broken-color study in gouache. Two passes of a round-ended filbert carry flecks of nearby color across one another, leaving fine parallel tracks in the matte paint.'
  override readonly strength = 0.78
  override readonly title = 'Filbert study'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'the bristle channels soften first, then the individual touches of the brush',
      },
      {
        base: 'light',
        description: 'low rounded strokes of matte paint pick up raking light on their brushed backs',
      },
      {
        base: 'texture',
        description: 'each dab carries the color at the heel of the brush in a bow across the ground color',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, map, position, uvPerMeter}: CanvasSurface) {
    // Two crossing passes. In either pass the hairs all bend together, but where each brushful began (and therefore the color it carries) changes stroke by stroke.
    const bend = mx_noise_float(position.mul(7)).mul(0.016)
    let color = image
    let relief: Node<'float'> = float(0)
    for (const [angle, length, width] of [[0.38, 0.041, 0.018], [-0.74, 0.031, 0.013]] as const) {
      const pitch = vec2(length, width)
      const grid = rotate(position, angle).add(vec2(0, bend)).div(pitch)
      const row = grid.y.floor()
      const stagger = mx_cell_noise_vec3(vec2(row, 2.7)).x
      const shifted = grid.add(vec2(stagger, 0))
      const seed = mx_cell_noise_vec3(shifted.floor())
      const p = shifted.fract().sub(0.5).sub(seed.xy.sub(0.5).mul(0.08))
      const across = p.y.add(p.x.mul(p.x).mul(seed.z.sub(0.5).mul(0.48)))
      const hairs = across.mul(width * 2 * Math.PI / 0.0016).add(seed.x.mul(12)).sin().mul(fine(0.0016))
      const oval = vec2(p.x.mul(2.26), across.mul(2.8)).length()
      const load = oval.add(hairs.mul(0.045)).smoothstep(0.64, 1).oneMinus().mul(fine(width))
      // Do not differentiate the snapped sample position across dabs: the brush picks up one local sample, not the average color of two widely separated heels.
      const fromHeel = rotate(p.add(vec2(0.14, 0)).mul(pitch), -angle)
      const picked = texture(map, uv().sub(fromHeel.mul(uvPerMeter)).clamp()).grad(uv().dFdx(), uv().dFdy()).rgb
      // Let a brush cross a tonal boundary without obliterating the drawing there, particularly around eyes and lettering.
      const deposit = image.sqrt().sub(picked.sqrt()).length().smoothstep(0.12, 0.53).mul(-0.75).add(0.91)
      color = mix(color, picked.mul(seed.z.mul(0.24).add(0.9)).mul(hairs.mul(0.09).add(1)), load.mul(deposit))
      relief = mix(relief, hairs.mul(0.00012).add(0.0009), load)
    }
    material.colorNode = color
    material.normalNode = heightNormal(relief)
    material.roughness = 0.83
  }
}
