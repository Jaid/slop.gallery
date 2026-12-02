import type {PartySite} from '../lib/partySite.ts'
import type {TinselPiece} from './flights.ts'
import type {AudioOutput} from 'procedural-audio'

import EffectSound from '#src/lib/audio/EffectSound.ts'

import {offsetPosition} from '../lib/partySite.ts'
import {tinselDone, tinselOffset} from './flights.ts'

/** the pitches of the sleigh bells, a little out of tune with each other as real ones are, and the inharmonic partial each rings with */
const bells = [2350, 2790, 3130, 3520, 4180]
const partial = 2.76
/** the glockenspiel’s run up a C major arpeggio as the stars burst out, in hertz */
const arpeggio = [1046.5, 1318.5, 1568, 2093, 2637]

/**
 * The sound of tinsel, stars and baubles bursting out of `site`: a soft pop of a party cracker, a glockenspiel running up an arpeggio as the stars fly out, sleigh bells shaken in a swell while the tinsel streams out, each jingle heard from where a strand is at that moment, and a soft rustle of foil as it settles, all in a warm, roomy hall.
 * It cleans up after itself once it has rung out.
 */
export default function playSleighBells(output: AudioOutput, site: PartySite, pieces: ReadonlyArray<TinselPiece>) {
  const sound = new EffectSound(output, site.center, {
    brightness: 0.7,
    decay: 0.5,
    length: 1.6,
    wet: 0.34,
  })
  const {now} = sound
  const floor = site.floor - site.center[1]
  // The pop of a party cracker.
  sound.hiss(now, 0.09, {
    filter: {
      type: 'bandpass',
      frequency: 1400,
      end: 500,
      q: 1.1,
    },
    volume: 0.09,
    attack: 0.002,
  })
  sound.tone(now, 0.08, {
    frequency: 220,
    end: 90,
    volume: 0.05,
    attack: 0.002,
  })
  // A glockenspiel running up the arpeggio as the stars fly out.
  const stars = pieces.filter(piece => piece.kind === 1)
  for (const [index, frequency] of arpeggio.entries()) {
    const star = stars[index * 3 % stars.length]
    const at = now + 0.04 + index * 0.07
    const panner = sound.pannerAt(offsetPosition(site, tinselOffset(star, 0.3, floor)))
    sound.tone(at, 1.2, {
      frequency,
      volume: 0.03 - index * 0.002,
      attack: 0.003,
    }, panner)
    sound.tone(at, 0.35, {
      frequency: frequency * 2.76,
      volume: 0.007,
      attack: 0.002,
    }, panner)
  }
  // Sleigh bells shaken in a swell while the tinsel streams out, from where its strands are.
  const strands = pieces.filter(piece => piece.kind === 0)
  const shakes = 22
  for (let shake = 0; shake < shakes; shake++) {
    const progress = shake / shakes
    const swell = Math.sin(Math.min(1, progress * 1.3) * Math.PI) ** 1.2
    const strand = strands[shake * 5 % strands.length]
    const at = now + 0.12 + shake * 0.085 + shake % 3 * 0.008
    const panner = sound.pannerAt(offsetPosition(site, tinselOffset(strand, at - now - strand.delay, floor)))
    for (const [index, bell] of bells.entries()) {
      // Not every bell rings at every shake, which keeps the jingle loose.
      if (!((shake * 7 + index * 3) % 5 < 3)) {
        continue
      }
      const pitch = bell * (1 + ((shake + index) % 3 - 1) * 0.004)
      const volume = 0.016 * swell * (0.7 + (index * 0.13 + shake * 0.37) % 0.3)
      sound.tone(at + index * 0.004, 0.32, {
        frequency: pitch,
        volume,
        attack: 0.002,
      }, panner)
      sound.tone(at + index * 0.004, 0.1, {
        frequency: pitch * partial,
        volume: volume * 0.35,
        attack: 0.001,
      }, panner)
    }
  }
  // The foil rustling softly as it settles.
  sound.hiss(now + 0.3, Math.max(1.5, tinselDone - 0.8), {
    filter: {
      type: 'highpass',
      frequency: 5200,
      end: 3600,
      q: 0.7,
    },
    volume: 0.012,
    attack: 0.5,
    hold: 0.6,
  })
  sound.finish(2)
}
