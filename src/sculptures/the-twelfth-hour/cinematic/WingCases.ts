import {smoothstep} from 'math'

import {samples} from '../../lib/sections.ts'
import WingCases, {field, flutes} from '../WingCases.ts'

const {abs, floor} = Math
/** how many rows of barbs there are from the hinge to the tip */
const rows = 40
/** Where a row has its sections. The last two lie close together, where it ends in a step above the next one. */
const shares = [0, 0.5, 0.97]
/** how far a barb reaches ahead on the crest of its flute, as a share of the way */
const reach = 0.03
/** how far a place on a section is from the crest of its flute, 1 in the valleys between them, on the inside and on the rim */
const fromCrest = (across: number, face: number) => {
  if (face < 1 || abs(across) > field) {
    return 1
  }
  const place = (across / field + 1) / 2 * flutes
  return 2 * abs(place - floor(place) - 0.5)
}

/** The same wing cases, with barbs like those of a feather on every flute. The sections run along the barbs, so their edges are sharp. */
export default class extends WingCases {
  protected override barbs(isSimple: boolean, step: number, across: number, face: number) {
    if (isSimple) {
      return 0
    }
    const row = step * rows
    const height = 0.0035 * smoothstep(0.02, 0.12, step) * smoothstep(0.97, 0.86, step) * smoothstep(1, 0.6, fromCrest(across, face))
    return height * (row - floor(row + 1e-6))
  }

  protected override lead(isSimple: boolean, step: number, across: number, face: number) {
    return isSimple ? 0 : reach * (1 - fromCrest(across, face)) * smoothstep(0, 0.15, step) * smoothstep(1, 0.85, step)
  }

  protected override steps(detail: number) {
    return detail === 1 ? super.steps(1) : [...samples(rows, i => shares.map(share => (i + share) / rows)).flat(), 1]
  }
}
