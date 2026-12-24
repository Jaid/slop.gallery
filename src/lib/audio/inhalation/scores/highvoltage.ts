import type Cue from '../Cue.ts'

import {bus, highPass, saw, sides, spread, struck, thump, turn} from '../voices.ts'

/** Arcs climb up between two rails like in a mad scientist’s lab, each buzzing brighter and faster until it stretches too far and snaps. The breaker slams shut on all of it. The transformer groans under the load, spits a few more arcs and winds down. */
export default function highvoltage(cue: Cue) {
  const {peak, tail} = cue
  /** Mains hum with a burst of sparks in every half wave, brighter the longer the arc. */
  const arc = (bright: (t: number) => number, rough: number) => {
    let force = 1
    let lap = -1
    let hiss = 0
    return (p: number, t: number) => {
      const along = p / turn
      const x = along % 1
      if (Math.floor(along) !== lap) {
        lap = Math.floor(along)
        force = 1 - rough * cue.random()
      }
      const open = bright(t)
      const noise = spread(cue)
      hiss += (0.16 + 0.6 * open) * (noise - hiss)
      const fry = (noise * open + hiss) * Math.exp(-x * (11 - 5 * open)) * 1.5
      return force * (0.62 * saw(p, 18, 2.5 + 13 * open) + fry)
    }
  }
  const climbs = [1, 0.66, 0.4, 0.21, 0.07]
  for (let i = 0; i < climbs.length - 1; i++) {
    const from = -peak * climbs[i] + 0.004
    const length = -peak * climbs[i + 1] - from - 0.012
    const pan = i % 2 ? 0.55 : -0.55
    cue.wave({
      at: from,
      attack: length * 0.86,
      bend: 2.2,
      frequency: 100 + 4 * i,
      end: 176 + 18 * i,
      gain: 0.5 + 0.12 * i,
      length,
      pan: [pan, -pan * 0.6],
      release: 1.4,
      rise: 0.9,
    }, arc(t => 0.06 + 0.84 * t ** 1.8, 0.5))
    cue.wave({
      at: from,
      attack: length * 0.9,
      bend: 1.6,
      frequency: 640 + 90 * i,
      end: 2300 + 340 * i,
      gain: 0.09,
      length,
      pan: [pan, -pan * 0.6],
      release: 1.4,
      rise: 2,
    }, p => Math.tanh(2 * Math.sin(p + 1.8 * Math.sin(p * 0.121))))
    // It lets go at the top.
    cue.air({
      at: from + length,
      attack: 0.0003,
      frequency: 7600,
      end: 1500,
      gain: 1.05 + 0.22 * i,
      length: 0.016,
      pan: -pan * 0.6,
    }, 0.7)
  }
  bus(cue, own => {
    for (const side of sides) {
      own.wave({
        at: 0,
        attack: 0.004,
        bend: 1.5,
        frequency: 100 + side * 0.7,
        end: 47 + side * 0.6,
        gain: 1.05,
        length: tail,
        pan: side * 0.6,
        release: 1.5,
      }, (p, t, time) => (Math.tanh(3.2 * Math.sin(p) + 1.3 * Math.sin(p * 2 + 0.6)) + 0.4 * Math.sin(p * 0.5)) * (0.74 + 0.26 * Math.cos(turn * (9 * t - 3.5 * t * t + 2 * (time / tail - t)))))
      own.wave({
        at: 0,
        attack: 0.001,
        frequency: 100 + side,
        gain: 1.5,
        length: tail * 0.44,
        pan: side * 0.85,
        release: 4.4,
      }, arc(t => 0.95 * (1 - t) ** 0.8, 0.35))
    }
    thump(own, 3.5, 168, 0.32)
    // The iron of the breaker itself.
    struck(own, {
      at: 0.0006,
      frequency: 94,
      gain: 1.2,
      length: 0.34,
      ratios: [1, 1.47, 2.09, 2.56, 3.9, 5.2],
      soft: 0.28,
    })
  }, () => {
    const cut = highPass(28)
    return sample => cut(Math.tanh(sample * 1.15))
  })
  for (const side of sides) {
    cue.air({
      at: 0,
      attack: 0.0004,
      frequency: 8800,
      end: 1100,
      gain: 1.9,
      length: 0.06,
      pan: side * 0.7,
    }, 0.6)
  }
  // A few arcs strike again, shorter and shorter.
  for (const [i, part] of [0.3, 0.42, 0.51, 0.63, 0.7, 0.81, 0.93, 1.1, 1.38].entries()) {
    const length = tail * (0.085 - 0.007 * i)
    const pan = i % 2 ? 0.85 : -0.85
    cue.wave({
      at: tail * part,
      attack: 0.0015,
      frequency: 118 - 7 * i,
      gain: 1.05 * 0.86 ** i,
      length,
      pan,
      release: 1.6,
    }, arc(t => 0.9 - 0.4 * t, 0.6))
    cue.air({
      at: tail * part,
      attack: 0.0003,
      frequency: 7200,
      end: 1900,
      gain: 1.3 - 0.12 * i,
      length: 0.011,
      pan,
    }, 0.8)
  }
  cue.hall(0.1)
  cue.finish(0.16)
}
