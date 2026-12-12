import type {Node} from 'three/webgpu'

import {mx_cell_noise_float, mx_cell_noise_vec3, step, vec3} from 'three/tsl'

/** A place for one glitter grain per square of `pitch` meters. As it recedes, a coarser square stands for several grains so a facet can still catch a lamp. Each parent chooses between the two levels instead of averaging their normals into a facet neither has. `position` and `pixel` are both in meters at scale 1. */
export default function grainCell(position: Node<'vec2'>, pixel: Node<'float'>, pitch: number) {
  // Keep a square about 2.5 pixels wide, doubling it at most ten times.
  const detail = pixel.mul(2.5 / pitch).max(1).log2().min(10).toVar()
  const finest = detail.floor()
  const coarser = position.div(finest.add(1).exp2().mul(pitch)).floor()
  const level = finest.add(step(mx_cell_noise_float(vec3(coarser, finest.add(1).mul(7))), detail.fract())).toVar()
  const size = level.exp2().mul(pitch)
  const square = position.div(size)
  const cell = square.floor()
  return {
    level,
    size,
    local: square.fract().sub(0.5),
    random: (stream: number) => mx_cell_noise_vec3(vec3(cell, level.mul(11).add(stream))),
  }
}
