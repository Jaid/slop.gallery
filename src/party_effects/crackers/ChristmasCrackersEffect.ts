import type {PartySite} from '../lib/partySite.ts'
import type {AudioOutput} from 'procedural-audio'

import PartyEffect from '../base/PartyEffect.ts'
import {around} from '../lib/partySite.ts'
import playCrackerPop from './crackerPop.ts'
import CrackerShower from './CrackerShower.ts'
import {crackerOffset, crackerPieces, crackersDone} from './flights.ts'

/** seconds between fixed-grid extent samples */
const extentStep = 0.25

/** Christmas crackers bursting open in foil, ribbons and confetti, with snapping paper, a bright glockenspiel chord and a final sleigh-bell shimmer. */
export default class ChristmasCrackersEffect extends PartyEffect {
  readonly duration = crackersDone
  readonly id = 'crackers'
  readonly title = 'Christmas crackers'

  createSprites() {
    return new CrackerShower(crackerPieces)
  }

  /** Every cracker, streamer, confetti slip and spark from `since` until it fades, never below the site’s floor. */
  extent(floor: number, since = 0) {
    return crackerPieces.flatMap(piece => {
      if (since > piece.delay + piece.life) {
        return []
      }
      const first = Math.floor(Math.max(0, since - piece.delay) / extentStep)
      const last = Math.ceil(piece.life / extentStep)
      const times = Array.from({length: last - first + 1}, (_, index) => Math.min(piece.life, (first + index) * extentStep))
      const radius = piece.kind === 0 ? piece.size * 1.3 : piece.size
      return times.flatMap(seconds => around(crackerOffset(piece, seconds, floor), radius).map(([along, up, out]) => [along, Math.max(floor, up), out] as const))
    })
  }

  sound(audio: AudioOutput, site: PartySite) {
    playCrackerPop(audio, site, crackerPieces)
  }
}
