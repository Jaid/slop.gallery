import type {Position} from '../types.ts'
import type {FootprintInput} from './base/Box.ts'

import Box from './base/Box.ts'

export type SkyBoxInput = FootprintInput & {
  floor: number
}

/** the column over its footprint from its floor up */
export default class SkyBox extends Box {
  readonly floor: number

  constructor(input: SkyBoxInput) {
    super(input)
    this.floor = input.floor
  }

  get bottom() {
    return this.floor
  }

  get top() {
    return Infinity
  }

  contains(position: Position) {
    return position[1] >= this.floor && this.footprintContains(position)
  }

  translate(offset: Position) {
    return new SkyBox({
      ...this.translateFootprint(offset),
      floor: this.floor + offset[1],
    })
  }
}
