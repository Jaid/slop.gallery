import type {Position} from '../types.ts'
import type {FootprintInput} from './base/Box.ts'

import Box from './base/Box.ts'

export type VoidBoxInput = FootprintInput & {
  ceiling: number
}

/** the column under its footprint from its ceiling down */
export default class VoidBox extends Box {
  readonly ceiling: number

  constructor(input: VoidBoxInput) {
    super(input)
    this.ceiling = input.ceiling
  }

  get bottom() {
    return -Infinity
  }

  get top() {
    return this.ceiling
  }

  contains(position: Position) {
    return position[1] <= this.ceiling && this.footprintContains(position)
  }

  translate(offset: Position) {
    return new VoidBox({
      ...this.translateFootprint(offset),
      ceiling: this.ceiling + offset[1],
    })
  }
}
