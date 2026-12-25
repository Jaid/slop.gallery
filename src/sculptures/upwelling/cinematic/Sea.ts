import {round} from '../Current.ts'
import SimpleSea from '../Sea.ts'

/** The same sea with fine streaks along the backs of its strands. */
export default class extends SimpleSea {
  override getDepth(place: number) {
    const streaks = 0.13 * (1 - round(place * 4, 1.6)) * round(place, 2.4)
    return super.getDepth(place) + streaks
  }
}
