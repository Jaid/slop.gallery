import type Cue from '../Cue.ts'

import {bus, highPass, sides, spread, turn} from '../voices.ts'

/** Rockets scream up, each launched a little sooner after the last, and all of them burst at once. The stars they were packed with crackle down like golden rain, and the hills throw the blast back twice. */
export default function fireworks(cue: Cue) {
  const {peak, tail} = cue
  const rockets = 8
  for (let i = 0; i < rockets; i++) {
    const t = i / rockets
    const side = i % 2 ? 1 : -1
    const at = -peak * (0.13 + 0.85 * (1 - t) ** 1.25)
    const length = -at - 0.005
    const pitch = 720 * 2 ** (i * 5 % rockets / rockets * 0.8)
    // The mortar coughs it out.
    cue.tone({
      at,
      attack: 0.002,
      bend: 0.3,
      frequency: 236,
      end: 58,
      gain: 0.7,
      length: 0.085,
      pan: side * 0.6,
      partials: [0.4, 0.2],
    })
    cue.air({
      at,
      attack: 0.0008,
      frequency: 1900,
      end: 420,
      gain: 0.5,
      length: 0.03,
      pan: side * 0.6,
    }, 0.8)
    cue.wave({
      at: at + 0.01,
      attack: length * 0.8,
      bend: 0.7,
      frequency: pitch,
      end: pitch * 3.1,
      gain: 0.12 + 0.07 * t,
      length: length - 0.01,
      pan: [side * 0.9, side * 0.15],
      release: 1,
      rise: 1.1,
    }, (p, u) => Math.sin(p + 2.4 * Math.sin(turn * 47 * u * length)) + 0.3 * Math.sin(p * 2))
    cue.wave({
      at: at + 0.01,
      attack: length * 0.8,
      frequency: 1,
      gain: 0.32,
      length: length - 0.01,
      pan: [side * 0.9, side * 0.15],
      rise: 1.4,
    }, crackle(cue, 0.011))
  }
  bus(cue, own => {
    for (const [i, late] of [0, 0.007, 0.016, 0.028, 0.041].entries()) {
      const pan = [0, -0.8, 0.8, -0.45, 0.5][i]
      own.air({
        at: late,
        attack: 0.0012,
        frequency: 2600 - 300 * i,
        end: 105,
        gain: 2.9 - 0.4 * i,
        length: 0.2,
        pan,
        release: 4.4,
      }, 0.7)
      own.tone({
        at: late,
        attack: 0.002,
        bend: 0.2,
        frequency: 208 - 18 * i,
        end: 47,
        gain: 1.4 - 0.2 * i,
        length: 0.3,
        pan: pan * 0.6,
        partials: [0.45, 0.2],
      })
    }
    // The same blast off the hills, duller and farther away each time.
    for (const [i, part] of [0.3, 0.55, 0.88, 1.3].entries()) {
      own.air({
        at: tail * part,
        attack: 0.012 + 0.012 * i,
        frequency: 480 / (1 + 0.5 * i),
        end: 72,
        gain: 2.3 * 0.68 ** i,
        length: tail * 0.32,
        pan: i % 2 ? 0.85 : -0.85,
        release: 3.8,
      }, 0.8)
      own.tone({
        at: tail * part,
        attack: 0.01,
        bend: 0.3,
        frequency: 96,
        end: 42,
        gain: 0.85 * 0.68 ** i,
        length: tail * 0.3,
        pan: i % 2 ? 0.7 : -0.7,
        partials: [0.35],
      })
    }
  }, () => {
    const cut = highPass(28)
    return sample => cut(Math.tanh(sample * 1.25))
  })
  const stars = 330
  const embers = 170
  for (let i = 0; i < stars + embers; i++) {
    // The last of the golden rain burns on while it sinks, thinner and thinner.
    const late = Math.max(0, i - stars + 1) / embers
    const t = late ? 1 : (i + cue.random()) / stars
    const force = cue.random() ** 2.2
    cue.air({
      at: tail * (0.035 + 0.86 * t ** 1.2 + 1.9 * late ** 1.5),
      attack: 0.0002,
      frequency: 2700 + 5600 * cue.random(),
      end: 1500,
      gain: (0.5 + 2.4 * force) * (1 - 0.62 * t) * (1 - late) ** 1.2,
      length: 0.0025 + 0.006 * force,
      pan: spread(cue) * 0.96,
    }, 0.9)
  }
  for (const side of sides) {
    let flicker = 0
    cue.wave({
      at: 0.02,
      attack: tail * 0.16,
      frequency: 1,
      gain: 0.24,
      length: tail - 0.02,
      pan: side * 0.85,
      release: 2,
    }, () => {
      flicker += 0.0035 * (cue.random() ** 3 * 4 - flicker)
      return spread(cue) * flicker
    })
  }
  cue.hall(0.12)
  cue.finish(0.16)
}
/** Crackling: every so often a spark jumps, gone within a millisecond. */
function crackle(cue: Cue, often: number, fall = 0.93) {
  let spark = 0
  return () => {
    spark = cue.random() < often ? 1 : spark * fall
    return spread(cue) * spark
  }
}
