import type {PartySite} from '../lib/partySite.ts'
import type {AudioOutput} from 'procedural-audio'

import PartyEffect from '../base/PartyEffect.ts'
import {around} from '../lib/partySite.ts'
import DancingGingerbread from './DancingGingerbread.ts'
import {gingerbreadDone, gingerbreadOffset, gingerbreadPieces} from './flights.ts'
import playGingerbreadJig from './gingerbreadJig.ts'

/** seconds between the moments `extent` samples */
const extentStep = 0.2

/** Gingerbread dancers burst out of their origin with a pop of a biscuit tin and a music-box jig: six iced figures tumble to the floor through flour, sugar and bouncing gumdrops, dance in two wings, hold a pose with every arm raised and crumble into crumbs. */
export default class GingerbreadEffect extends PartyEffect {
  readonly duration = gingerbreadDone
  readonly id = 'gingerbread'
  readonly title = 'Gingerbread jig'

  createSprites() {
    return new DancingGingerbread(gingerbreadPieces)
  }

  /**
   * Every dancer, gumdrop, puff, glint and crumb along its way from `since` until it is gone, at or above `floor`.
   * Moments lie on one fixed grid of {@link extentStep}, so what is still to come always lies inside the whole show’s extent.
   */
  extent(floor: number, since = 0) {
    return gingerbreadPieces.flatMap(piece => {
      if (since > piece.delay + piece.life) {
        return []
      }
      const first = Math.floor(Math.max(0, since - piece.delay) / extentStep)
      const last = Math.ceil(piece.life / extentStep)
      const times = Array.from({length: last - first + 1}, (_, index) => Math.min(piece.life, (first + index) * extentStep))
      const radius = piece.size * (piece.kind === 0 ? 0.85 : 0.7)
      return times.flatMap(seconds => around(gingerbreadOffset(piece, seconds, floor), radius).map(([along, up, out]) => [along, Math.max(floor, up), out] as const))
    })
  }

  sound(audio: AudioOutput, site: PartySite) {
    playGingerbreadJig(audio, site)
  }
}
