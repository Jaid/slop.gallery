import type {BoardLayout} from 'wood-materials'

import hsl from 'okhsl'
import WoodMaterial, {sawMarks} from 'wood-materials'

import {woodFinishes} from './woods.ts'

/** the arcs the sawmill’s blade left on the boards, which nobody planed */
const roughSawn = sawMarks()

/** The cedar lining’s boards, standing unbroken from floor to ceiling on every wall, whichever way it faces, and running diagonally over ceilings and reveals, with narrow dark seams between them. */
export const cedarLining: BoardLayout = {
  axis: 'x',
  angle: -Math.PI / 4,
  walls: 'upright',
  width: 0.25,
  length: [Infinity, Infinity],
  bevel: 0.008,
  seam: 0.005,
  seed: 7,
  seamColor: hsl.integer(56, 28, 11),
}

/** Vertical, rough-sawn cedar boards with narrow dark seams, a finish of the shared wood on the shared boards. */
export default class LodgeWoodMaterial extends WoodMaterial {
  constructor() {
    super(woodFinishes.cedar, {
      boards: cedarLining,
      marks: roughSawn,
    })
  }
}
