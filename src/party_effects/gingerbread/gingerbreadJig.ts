import type {PartySite} from '../lib/partySite.ts'
import type {AudioOutput} from 'procedural-audio'

import EffectSound from '#src/lib/audio/EffectSound.ts'

import {offsetPosition} from '../lib/partySite.ts'
import {crumblesAt, gingerbreadDancers, gingerbreadGumdrops, jig, landsAt} from './flights.ts'

/** the jig’s tune on the music box, two notes to a beat in G major, as midi notes from its pickup on the first beat to its high last note */
const tune = [74, 79, 83, 79, 81, 83, 86, 83, 84, 81, 79, 76, 74, 78, 79, 86]
/** the root under every other beat of the tune and under its final chord, as midi notes */
const roots = [55, 62, 60, 62]
/** the inharmonic partial every tine of the music box rings with */
const partial = 2.76
const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/**
 * The sound of the gingerbread dancers bursting out of `site`: the pop of a biscuit tin and a whoosh of flour, a soft baked thud from every dancer as it lands, a plink from every gumdrop, a music box playing the tune the dancers hop to, with wooden spoons clicking on its beats and a low root under it, a bright chord as they settle into their pose and a crackle from each of them as it crumbles at its spot, all in a warm, roomy hall.
 * It cleans up after itself once it has rung out.
 */
export default function playGingerbreadJig(output: AudioOutput, site: PartySite) {
  const sound = new EffectSound(output, site.center, {
    brightness: 0.65,
    decay: 0.45,
    length: 1.5,
    wet: 0.3,
  })
  const {now} = sound
  const floor = site.floor - site.center[1]
  const atSpot = ({spot}: typeof gingerbreadDancers[number], height: number) => sound.pannerAt(offsetPosition(site, [spot[0], floor + height, spot[1]]))
  // The pop of a biscuit tin coming open, and the flour it throws up.
  sound.tone(now, 0.09, {
    frequency: 540,
    end: 180,
    volume: 0.035,
    attack: 0.002,
  })
  sound.tone(now, 0.05, {
    frequency: 1240,
    end: 700,
    volume: 0.012,
    attack: 0.001,
  })
  sound.hiss(now, 0.12, {
    filter: {
      type: 'bandpass',
      frequency: 1500,
      end: 650,
      q: 1.2,
    },
    volume: 0.06,
    attack: 0.002,
  })
  sound.hiss(now + 0.03, 0.65, {
    filter: {
      type: 'bandpass',
      frequency: 900,
      end: 450,
      q: 0.8,
    },
    volume: 0.05,
    attack: 0.06,
  })
  sound.hiss(now + 0.15, 1.1, {
    filter: {
      type: 'highpass',
      frequency: 5200,
      q: 0.7,
    },
    volume: 0.008,
    attack: 0.2,
  })
  // Every dancer lands with a soft baked thud at its spot, and every gumdrop with a little jelly plink beside them.
  for (const dancer of gingerbreadDancers) {
    const at = now + landsAt(dancer)
    const panner = atSpot(dancer, 0.12)
    sound.tone(at, 0.1, {
      frequency: 150,
      end: 70,
      volume: 0.045,
      attack: 0.003,
    }, panner)
    sound.hiss(at, 0.05, {
      filter: {
        type: 'bandpass',
        frequency: 700,
        q: 0.9,
      },
      volume: 0.015,
      attack: 0.002,
    }, panner)
  }
  for (const gumdrop of gingerbreadGumdrops) {
    const at = now + landsAt(gumdrop)
    sound.tone(at, 0.07, {
      frequency: 340 + gumdrop.phase * 120,
      end: 520 + gumdrop.phase * 160,
      volume: 0.012,
      attack: 0.002,
    }, atSpot(gumdrop, 0.08))
  }
  // The music box plays the tune as the jig begins, two notes to a beat, the first of each pair struck a little harder where the dancers land from their hops.
  for (const [index, midi] of tune.entries()) {
    const at = now + jig.start + index * jig.beat / 2
    const pitch = frequency(midi)
    const volume = index % 2 === 0 ? 0.026 : 0.019
    sound.tone(at, 0.85, {
      frequency: pitch,
      volume,
      attack: 0.003,
    })
    sound.tone(at, 0.24, {
      frequency: pitch * partial,
      volume: volume * 0.28,
      attack: 0.001,
    })
  }
  // Wooden spoons click on every beat, and a low root sounds under every other one.
  for (let beat = 0; beat < jig.beats; beat++) {
    const at = now + jig.start + beat * jig.beat
    sound.hiss(at, 0.035, {
      filter: {
        type: 'bandpass',
        frequency: beat % 2 === 0 ? 2400 : 2100,
        q: 5,
      },
      volume: 0.012,
      attack: 0.001,
    })
    if (beat % 2 === 0) {
      sound.tone(at, 0.5, {
        type: 'triangle',
        frequency: frequency(roots[beat / 2]),
        volume: 0.02,
        attack: 0.005,
      })
    }
  }
  // A bright chord rings out as the last beat settles the dancers into their pose.
  const pose = now + jig.start + jig.beats * jig.beat
  for (const [index, midi] of [79, 83, 86, 91].entries()) {
    const pitch = frequency(midi)
    sound.tone(pose + index * 0.05, 1.1, {
      frequency: pitch,
      volume: 0.018,
      attack: 0.003,
    })
    sound.tone(pose + index * 0.05, 0.3, {
      frequency: pitch * partial,
      volume: 0.005,
      attack: 0.001,
    })
  }
  // Every dancer crackles at its spot as it crumbles, a few dry snaps one after another.
  for (const dancer of gingerbreadDancers) {
    const panner = atSpot(dancer, 0.25)
    for (let snap = 0; snap < 3; snap++) {
      sound.hiss(now + crumblesAt(dancer) + snap * 0.09 + dancer.phase * 0.03, 0.035, {
        filter: {
          type: 'highpass',
          frequency: 2800,
          q: 0.8,
        },
        volume: 0.011 - snap * 0.002,
        attack: 0.001,
      }, panner)
    }
  }
  sound.finish(2)
}
