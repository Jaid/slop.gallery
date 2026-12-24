import type Cue from '../Cue.ts'

import {b3, b4, bus, e4, e5, gis3, gis4, highPass, sides, spread, struck, thump, turn} from '../voices.ts'

const glass = [1, 2.32, 4.25]
/** Something shatters and time slows to a crawl, so everything sinks. Shards turn past, moaning, between two beats of a heart. Then time catches up and the whole crash comes at once. It slows down again right away: the pieces ring lower and longer and further apart. */
export default function bullettime(cue: Cue) {
  const {peak, tail} = cue
  const heart = (own: Cue, at: number, gain: number) => {
    for (const [i, late] of [0, 0.115].entries()) {
      own.tone({
        at: at + late,
        attack: 0.006,
        bend: 0.3,
        frequency: 92 - 14 * i,
        end: 41,
        gain: gain * (1 - 0.3 * i),
        length: 0.12,
        partials: [0.5, 0.22],
        release: 3.6,
      })
    }
  }
  // It breaks at full speed, and that speed drains out of it.
  for (let i = 0; i < 24; i++) {
    const t = i / 24
    const frequency = 1500 * 2 ** (1.8 * cue.random())
    cue.tone({
      at: -peak * (0.985 - 0.24 * t ** 1.6),
      attack: 0.0008,
      bend: 0.5,
      frequency: frequency * (1 - 0.55 * t),
      end: frequency * (1 - 0.55 * t) * 0.34,
      gain: 0.16 * (0.4 + cue.random()),
      length: 0.05 + 0.13 * t,
      pan: spread(cue) * 0.9,
      partials: [0, 0.3],
    })
  }
  const shards = 8
  for (let i = 0; i < shards; i++) {
    const t = i / shards
    const side = i % 2 ? 1 : -1
    const length = peak * (0.38 - 0.1 * t)
    const frequency = [e4, b3, gis4, e4 * 1.5, b4, gis3, e5, gis4][i]
    cue.wave({
      at: -peak * (0.36 + 0.44 * (1 - t)),
      attack: length * 0.48,
      bend: 1.6,
      frequency: frequency * 1.06,
      end: frequency * 0.9,
      gain: 0.2 + 0.07 * t,
      length,
      pan: [-side * 0.95, side * 0.95],
      release: 3.2,
      rise: 1.7,
    }, (p, u) => (Math.sin(p) + 0.5 * Math.sin(p * 2.32) + 0.24 * Math.sin(p * 4.25)) * (0.45 + 0.55 * Math.cos(turn * (1.6 + 0.3 * i) * u + i) ** 2))
    cue.air({
      at: -peak * (0.36 + 0.44 * (1 - t)),
      attack: length * 0.48,
      frequency: 760,
      end: 310,
      gain: 0.62,
      length,
      pan: [-side * 0.95, side * 0.95],
      release: 3.2,
      rise: 2,
    }, 1.6)
  }
  bus(cue, own => {
    for (const side of sides) {
      own.wave({
        at: -peak,
        attack: 0.004,
        bend: 0.35,
        frequency: 420 + side * 6,
        end: 43 + side,
        gain: 0.62,
        length: peak * 0.6,
        pan: side * 0.6,
        release: 1.7,
      }, p => Math.tanh(1.8 * Math.sin(p)))
      // Time catches up.
      own.wave({
        at: -peak * 0.34,
        attack: peak * 0.34 - 0.006,
        bend: 2.6,
        frequency: 44 + side,
        end: 1650 + side * 30,
        gain: 0.62,
        length: peak * 0.34 - 0.002,
        pan: side * 0.7,
        rise: 1.9,
      }, p => Math.tanh(1.9 * Math.sin(p + 0.6 * Math.sin(p * 2.01))))
      own.air({
        at: -peak * 0.34,
        attack: peak * 0.34 - 0.005,
        bend: 1.8,
        frequency: 260,
        end: 8600,
        gain: 1.25,
        length: peak * 0.34 - 0.001,
        pan: [side, side * 0.2],
        rise: 2.6,
      }, 0.9)
      own.air({
        at: 0,
        attack: 0.0015,
        frequency: 2100,
        end: 88,
        gain: 3.3,
        length: 0.24,
        pan: side * 0.7,
        release: 4,
      }, 0.75)
      own.wave({
        at: 0.012,
        attack: 0.02,
        bend: 0.42,
        frequency: 372 + side * 5,
        end: 38 + side,
        gain: 1.2,
        length: tail - 0.012,
        pan: side * 0.6,
        release: 1.5,
      }, (p, t) => Math.tanh((2.6 - 1.4 * t) * Math.sin(p + 0.5 * Math.sin(p * 0.5))))
    }
    heart(own, -peak * 0.7, 1.05)
    heart(own, tail * 0.53, 1.15)
    heart(own, tail * 1.2, 0.6)
    thump(own, 3.6, 208, 0.26)
  }, () => {
    const cut = highPass(27)
    return sample => cut(Math.tanh(sample * 1.2))
  })
  for (const side of sides) {
    cue.air({
      at: 0,
      attack: 0.0005,
      frequency: 9200,
      end: 2100,
      gain: 2,
      length: 0.1,
      pan: side * 0.85,
    }, 0.55)
  }
  for (let i = 0; i < 80; i++) {
    struck(cue, {
      at: 0.034 * (i / 80) ** 1.4,
      frequency: 1300 * 2 ** (2.3 * cue.random()),
      gain: 0.3 * (0.3 + cue.random()),
      length: 0.09,
      pan: spread(cue),
      ratios: glass,
    })
  }
  const pieces = 34
  for (let i = 0; i < pieces + 14; i++) {
    const t = i / pieces
    // The slower time goes, the lower and the longer everything rings.
    const slow = 1 / (1 + 4.4 * t ** 0.8)
    const force = Math.min(1, 0.86 ** (i - pieces + 1))
    const frequency = 2500 * 2 ** (1.5 * cue.random()) * slow
    cue.tone({
      at: tail * (0.045 + 0.78 * t ** 1.25),
      attack: 0.0012 / slow,
      bend: 0.8,
      frequency,
      end: frequency * 0.46,
      gain: 0.36 * (0.45 + 0.7 * cue.random()) * force,
      length: Math.min(tail * 0.4, 0.05 / slow),
      pan: spread(cue) * 0.95,
      partials: [0.12, 0.32, 0.18],
      release: 3.4,
    })
  }
  cue.hall(0.12)
  cue.finish(0.16)
}
