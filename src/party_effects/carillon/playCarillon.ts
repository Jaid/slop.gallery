import type {PartySite} from '../lib/partySite.ts'
import type {CarolBell} from './score.ts'
import type {AudioOutput} from 'procedural-audio'

import EffectSound from '#src/lib/audio/EffectSound.ts'

import {offsetPosition} from '../lib/partySite.ts'
import {bellSeat, cadence} from './score.ts'

/** frequency ratio, relative level and decay in seconds; the tuned twelfth carries past the short, inharmonic attack */
const partials = [[1, 0.11, 1.5], [3, 0.035, 0.83], [4.17, 0.023, 0.24], [6.82, 0.012, 0.09]] as const

export default function playCarillon(output: AudioOutput, site: PartySite, choir: ReadonlyArray<CarolBell>) {
  const sound = new EffectSound(output, site.center, {
    brightness: 0.55,
    length: 1.4,
    decay: 0.38,
    wet: 0.28,
  })
  // The intake of air as the fan opens, before the first clapper touches brass.
  sound.hiss(sound.now, 0.52, {
    filter: {
      type: 'bandpass',
      frequency: 560,
      end: 2400,
      q: 0.7,
    },
    volume: 0.06,
    attack: 0.15,
  })
  for (const bell of choir) {
    const panner = sound.pannerAt(offsetPosition(site, bellSeat(bell, site.floor - site.center[1])))
    const chime = (cue: number, strength: number) => {
      const at = sound.now + cue
      for (const [ratio, volume, decay] of partials) {
        sound.tone(at, decay, {
          frequency: bell.frequency * ratio,
          volume: volume * strength,
          attack: 0.003,
        }, panner)
      }
      // A little of the fundamental rings back from the room underneath the localized strike.
      sound.tone(at + 0.036, 1.7, {
        frequency: bell.frequency,
        detune: -4,
        volume: 0.018 * strength,
        attack: 0.025,
      })
    }
    chime(bell.strike, 1)
    if (bell.harmonizes) {
      chime(cadence, 0.44)
    }
  }
  sound.finish(1.5)
}
