import type Cue from '../Cue.ts'

import {b5, e5, gis5, sides, spread, struck, thump, turn} from '../voices.ts'

/** A wine glass sings, louder and shakier, and begins to crack. Then a whole pane goes, and the pieces come down, each skipping a few times over the floor. */
export default function glasshouse(cue: Cue) {
  const {peak, tail} = cue
  const glass = [1, 2.32, 4.25, 6.63]
  for (const [i, frequency] of [e5, e5 * 1.006, b5, gis5 * 2].entries()) {
    cue.wave({
      at: -peak,
      attack: peak - 0.018,
      bend: 3,
      frequency,
      end: frequency * 1.022,
      gain: 0.3 / (1 + i * 0.45),
      length: peak - 0.002,
      pan: (i % 2 ? 0.6 : -0.6) * (i < 2 ? 1 : 0.7),
      rise: 1.5,
    }, (p, t) => Math.sin(p + 0.25 * Math.sin(p * 2)) * (1 - 0.5 * t * (0.5 + 0.5 * Math.cos(turn * (4 * t + 9 * t ** 3)))))
  }
  const cracks = 26
  for (let i = 0; i < cracks; i++) {
    const t = (i + cue.random()) / cracks
    const at = -peak * (0.01 + 0.72 * (1 - t) ** 1.8)
    const pan = spread(cue) * 0.9
    cue.air({
      at,
      attack: 0.0003,
      frequency: 6200 + 2800 * cue.random(),
      end: 2600,
      gain: 0.35 + 0.65 * t,
      length: 0.006 + 0.01 * cue.random(),
      pan,
    }, 0.9)
    struck(cue, {
      at,
      frequency: 1500 + 2100 * cue.random(),
      gain: 0.08 + 0.1 * t,
      length: 0.06,
      pan,
      ratios: glass.slice(0, 2),
    })
  }
  for (const side of sides) {
    cue.air({
      at: 0,
      attack: 0.0008,
      frequency: 8800,
      end: 2700,
      gain: 2.1,
      length: 0.15,
      pan: side * 0.85,
    }, 0.55)
    cue.air({
      at: 0.004,
      attack: 0.003,
      frequency: 1150,
      end: 320,
      gain: 1.5,
      length: 0.1,
      pan: side * 0.5,
    }, 0.8)
  }
  thump(cue, 1.5, 172, 0.16)
  /** a splinter that rings and skips a few times, sooner each time */
  const skip = (at: number, frequency: number, gain: number, pan: number, times: number) => {
    let [when, wait, force] = [at, 0.05 + 0.07 * cue.random(), gain]
    for (let bounce = 0; bounce < times; bounce++) {
      struck(cue, {
        at: when,
        frequency: frequency * (1 + spread(cue) * 0.012),
        gain: force,
        length: 0.035 + 260 / frequency,
        pan,
        ratios: glass.slice(0, frequency > 3600 ? 1 : 3),
      })
      when += wait
      wait *= 0.62
      force *= 0.66
    }
  }
  // Most of it breaks at once.
  for (let i = 0; i < 90; i++) {
    const t = i / 90
    skip(0.001 + 0.11 * t ** 1.6, 1300 * 2 ** (2.6 * cue.random()), 0.34 * (1 - 0.55 * t) * (0.3 + cue.random()), spread(cue), 1)
  }
  for (let i = 0; i < 46; i++) {
    const t = (i + cue.random()) / 46
    skip(tail * (0.12 + 0.68 * t), 1700 * 2 ** (2.2 * cue.random()), 0.42 * (1 - 0.5 * t) * (0.35 + cue.random()), spread(cue) * (0.4 + 0.6 * t), 4)
  }
  // Now and then one more lets go of the frame.
  for (let i = 0; i < 22; i++) {
    const t = (i + cue.random()) / 22
    skip(tail * (0.8 + 1.5 * t ** 1.5), 1700 * 2 ** (2 * cue.random()), 0.24 * (1 - t) ** 1.1 * (0.35 + cue.random()), spread(cue), 5)
  }
  cue.hall(0.1)
  cue.finish(0.16)
}
