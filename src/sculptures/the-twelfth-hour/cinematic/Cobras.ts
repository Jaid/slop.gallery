import type {Side} from '../shapes.ts'

import {samples} from '../../lib/sections.ts'
import {interpolate} from '../../lib/track.ts'
import Cobras, {hood, pedestal} from '../Cobras.ts'
import {tau} from '../shapes.ts'
import PalacePedestal from './PalacePedestal.ts'

const {floor, min, PI} = Math
/** the plates on the belly, from the coil to the throat */
const belly = {
  count: 18,
  from: 0.572,
  /** half its breadth, as an angle around the middle of the hood */
  half: PI / 7,
  to: 0.832,
}
const pitch = (belly.to - belly.from) / belly.count
/** Where a plate has its sections. The first two lie close together, where it reaches over the one beneath it. */
const shares = [0, 0.06, 0.55]

/** the same cobras with a ladder of plates down the belly, each above the palace of a king */
export default class extends Cobras {
  protected override getPedestal(x: number, z: number, side: Side) {
    return new PalacePedestal(this.mesh, pedestal, x, z, side)
  }

  protected override rows(detail: number) {
    const rows = super.rows(detail)
    if (detail === 1) {
      return rows
    }
    const heights = samples(belly.count, i => shares.map(share => belly.from + (i + share) * pitch)).flat()
    return [...rows.filter(([height]) => height < belly.from), ...heights.map(height => [height, ...interpolate(hood, height)]), ...rows.filter(([height]) => height > belly.to)]
  }

  protected override scutes(isSimple: boolean, height: number, angle: number) {
    if (isSimple || height < belly.from || height > belly.to || min(angle, tau - angle) > belly.half) {
      return 0
    }
    const plate = (height - belly.from) / pitch
    const share = plate - floor(plate + 1e-6)
    return share < shares[1] / 2 ? 0.001 : 0.0045 - 0.0035 * share
  }
}
