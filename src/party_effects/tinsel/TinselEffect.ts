import type {PartySite} from '../lib/partySite.ts'
import type {AudioOutput} from 'procedural-audio'

import PartyEffect from '../base/PartyEffect.ts'
import {around} from '../lib/partySite.ts'
import {tinselDone, tinselOffset, tinselPieces} from './flights.ts'
import playSleighBells from './sleighBells.ts'
import TinselShower from './TinselShower.ts'

/** seconds between the moments `extent` samples */
const extentStep = 0.25

/** A shower of tinsel bursts out of its origin with a jingle of sleigh bells: shimmering strands twirling down, golden stars tumbling out ahead of them, glass baubles bouncing out among them and glitter sparkling throughout. */
export default class TinselEffect extends PartyEffect {
  readonly duration = tinselDone
  readonly id = 'tinsel'
  readonly title = 'Tinsel'

  createSprites() {
    return new TinselShower(tinselPieces)
  }

  /**
   * Every strand, star, bauble and glint along its flight from `since` until it fades away, at or above `floor`.
   * Moments lie on one fixed grid of {@link extentStep}, so what is still to come always lies inside the whole show’s extent.
   */
  extent(floor: number, since = 0) {
    return tinselPieces.flatMap(piece => {
      if (since > piece.delay + piece.life) {
        return []
      }
      const first = Math.floor(Math.max(0, since - piece.delay) / extentStep)
      const last = Math.ceil(piece.life / extentStep)
      const times = Array.from({length: last - first + 1}, (_, index) => Math.min(piece.life, (first + index) * extentStep))
      return times.flatMap(seconds => around(tinselOffset(piece, seconds, floor), piece.size / 2).map(([along, up, out]) => [along, Math.max(floor, up), out] as const))
    })
  }

  sound(audio: AudioOutput, site: PartySite) {
    playSleighBells(audio, site, tinselPieces)
  }
}
