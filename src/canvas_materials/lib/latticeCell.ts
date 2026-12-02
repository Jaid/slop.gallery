import type {Node} from 'three/webgpu'

import {mx_cell_noise_vec3, vec3} from 'three/tsl'

/** one square of a lattice that features are strewn over, one at most in each, which stay inside their square, so a point only ever looks at its own */
export type LatticeCell = {
  /** the square, whole-numbered */
  cell: Node<'vec2'>
  /** where the point lies from the square’s middle, in the units of the position */
  local: Node<'vec2'>
  /** three random numbers in 0–1 for the square, another three for every `stream` */
  random: (stream: number) => Node<'vec3'>
}

/** The square of a lattice `pitch` wide that `at` lies in; `layer` keeps the random numbers of several lattices apart. */
export default function latticeCell(at: Node<'vec2'>, pitch: number, layer: number): LatticeCell {
  const square = at.div(pitch)
  const cell = square.floor().toVar()
  return {
    cell,
    local: square.fract().sub(0.5).mul(pitch),
    random: stream => mx_cell_noise_vec3(vec3(cell, layer * 16 + stream)),
  }
}
