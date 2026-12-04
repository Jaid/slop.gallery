import type {PartySite} from '../lib/partySite.ts'
import type {CrackerPiece} from './flights.ts'
import type {AudioOutput} from 'procedural-audio'

import EffectSound from '#src/lib/audio/EffectSound.ts'

import {offsetPosition} from '../lib/partySite.ts'
import {crackerOffset, crackersDone} from './flights.ts'

/** the open C-major voicing that lands underneath the paper snaps */
const chime = [1046.5, 1318.5, 1568, 2093, 2637]
/** little sleigh bells with slightly inharmonic overtones */
const bells = [2350, 2790, 3130, 3520, 4180]
const bellPartial = 2.76

/** Several paper crackers snap from `site`, followed by a bright glockenspiel chord, traveling ribbons of bells and a long, soft rustle of wrapping paper. */
export default function playCrackerPop(output: AudioOutput, site: PartySite, pieces: ReadonlyArray<CrackerPiece>) {
  const sound = new EffectSound(output, site.center, {
    brightness: 0.75,
    decay: 0.58,
    length: 1.9,
    wet: 0.36,
  })
  const {now} = sound
  const floor = site.floor - site.center[1]
  const crackers = pieces.filter(piece => piece.kind === 0)
  // A handful of close, sharp paper snaps: wide hiss on top and a short woody thump underneath.
  for (const [index, at] of [0, 0.055, 0.12, 0.22, 0.34].entries()) {
    const cracker = crackers[index * 3 % crackers.length]
    const panner = sound.pannerAt(offsetPosition(site, crackerOffset(cracker, 0.12, floor)))
    sound.hiss(now + at, 0.065 + index * 0.007, {
      filter: {
        type: 'bandpass',
        frequency: 1800 + index * 220,
        end: 650,
        q: 0.8,
      },
      volume: 0.105 - index * 0.008,
      attack: 0.001,
    }, panner)
    sound.tone(now + at, 0.09, {
      frequency: 175 - index * 13,
      end: 72,
      volume: 0.022,
      attack: 0.002,
    }, panner)
  }
  // The prizes shine out on a glockenspiel chord, staggered by a few milliseconds as the confetti leaves the crackers.
  for (const [index, frequency] of chime.entries()) {
    const at = now + 0.12 + index * 0.018
    const confetti = pieces.find((piece, pieceIndex) => piece.kind === 2 && pieceIndex % 19 === index * 4 % 19) ?? pieces.at(-1)!
    const panner = sound.pannerAt(offsetPosition(site, crackerOffset(confetti, 0.2, floor)))
    sound.tone(at, 1.25, {
      frequency,
      volume: 0.026,
      attack: 0.003,
    }, panner)
    sound.tone(at, 0.34, {
      frequency: frequency * 2.76,
      volume: 0.006,
      attack: 0.002,
    }, panner)
  }
  // Small jingles travel with the first ribbons, swelling once and falling away before the paper rustle takes over.
  const ribbons = pieces.filter(piece => piece.kind === 1)
  for (let shake = 0; shake < 18; shake++) {
    const progress = shake / 18
    const swell = Math.sin(progress * Math.PI) ** 1.4
    const ribbon = ribbons[shake * 5 % ribbons.length]
    const at = now + 0.24 + shake * 0.075
    const panner = sound.pannerAt(offsetPosition(site, crackerOffset(ribbon, at - now - ribbon.delay, floor)))
    for (const [index, bell] of bells.entries()) {
      if (!((shake * 5 + index * 3) % 7 < 3)) {
        continue
      }
      const pitch = bell * (1 + ((shake + index) % 3 - 1) * 0.005)
      const volume = 0.009 * swell * (0.8 + (index * 7 + shake * 3) % 5 * 0.08)
      sound.tone(at + index * 0.003, 0.28, {
        frequency: pitch,
        volume,
        attack: 0.002,
      }, panner)
      sound.tone(at + index * 0.003, 0.09, {
        frequency: pitch * bellPartial,
        volume: volume * 0.28,
        attack: 0.001,
      }, panner)
    }
  }
  sound.hiss(now + 0.24, Math.max(1.6, crackersDone - 0.6), {
    filter: {
      type: 'highpass',
      frequency: 4800,
      end: 2700,
      q: 0.7,
    },
    volume: 0.009,
    attack: 0.4,
    hold: 0.55,
  })
  sound.finish(2.3)
}
