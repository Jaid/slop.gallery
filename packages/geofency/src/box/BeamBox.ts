import type {Position} from '../types.ts'

import Box from './base/Box.ts'

/** an endless vertical column over its footprint */
export default class BeamBox extends Box {
  get bottom() {
    return -Infinity
  }

  get top() {
    return Infinity
  }

  contains(position: Position) {
    return this.footprintContains(position)
  }

  /** A copy of the box moved by the offset; a beam has no height to move. */
  translate(offset: Position) {
    return new BeamBox(this.translateFootprint(offset))
  }
}
