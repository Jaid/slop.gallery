import type {PassageSpan} from './passages/Passage.ts'
import type {PendantMount} from './pendants/CeilingProbe.ts'

/** One cross vault, between two pairs of piers, in world meters. */
export type ArcadeBay = {
  center: number
  halfLength: number
  index: number
}

/** The straight, lined part of the Corridor, not the open elbow at either end. The vaults, fanlights, paving and lamps are all set out from these same divisions. */
export default class GinkgoArcade {
  readonly bays: Array<ArcadeBay>
  readonly crown: number
  readonly from: number
  readonly middle = 5
  readonly mounts: Array<PendantMount>
  /** how far the flat bottom of a ceiling rose stands below the crown */
  readonly roseDrop = 0.14
  readonly spring: number
  readonly to: number
  readonly x: number

  constructor(span: PassageSpan, readonly floor: number, height: number, readonly radius: number) {
    this.x = span.start[0]
    this.from = span.start[1] + span.from
    this.to = span.start[1] + span.to
    this.crown = floor + height - 0.045
    this.spring = floor + 1.48
    // Ten equal bays and one wider crossing halfway along. The Lodge’s real window falls in the second lunette.
    const count = this.middle * 2 + 1
    const unit = (this.to - this.from) / (count + 0.35)
    let edge = this.from
    this.bays = Array.from({length: count}, (_, index) => {
      const halfLength = (index === this.middle ? 1.35 : 1) * unit / 2
      const center = edge + halfLength
      edge += halfLength * 2
      return {
        index,
        center,
        halfLength,
      }
    })
    const anchor = this.crown - this.roseDrop
    const drop = 0.54
    this.mounts = [this.bays[0], this.bays[this.middle], this.bays.at(-1)!].map(({center}) => ({
      anchor: [this.x, anchor, center],
      drop,
      light: [this.x, anchor - drop, center],
      normal: [0, -1, 0],
    }))
  }
}
