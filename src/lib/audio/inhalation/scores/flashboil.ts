import type Cue from '../Cue.ts'

import {foam, sides} from '../voices.ts'

/** Wet grains get smaller and hotter as the jets rise. Vapor bursts out, then the hiss resolves into discrete spits. */
export default function flashboil(cue: Cue) {
  const {peak, tail} = cue
  const draw = peak * 0.87
  foam(cue, -draw, draw, 155, t => [390 + 3100 * t ** 3, 0.045 + 0.14 * t, (cue.random() * 2 - 1) * (1 - t)])
  cue.air({
    at: -draw,
    length: draw,
    attack: draw - 0.035,
    frequency: 380,
    end: 4850,
    gain: 0.65,
    rise: 1.65,
  }, 1.35)
  cue.air({
    at: -0.001,
    length: 0.123,
    attack: 0.0015,
    frequency: 5900,
    end: 1080,
    gain: 1.42,
  }, 0.63)
  cue.tone({
    at: 0,
    length: 0.122,
    attack: 0.002,
    frequency: 375,
    end: 94,
    gain: 0.72,
    fm: [3.36, 1.2],
  })
  for (const side of sides) {
    cue.air({
      at: 0.004,
      length: tail,
      attack: 0.035,
      frequency: 4400,
      end: 1950,
      gain: 0.46,
      release: 2,
      pan: [side * 0.23, side],
    }, 1.04)
  }
  for (let i = 0; i < 128; i++) {
    // The first 93 spit until the introduction. The others are what is left on the hot plate, further and further apart.
    const late = Math.max(0, i - 92) / 35
    const t = late ? 1 : (i + cue.random()) / 93
    const at = tail * (0.045 + 0.84 * t ** 1.82 + 1.7 * late ** 1.6)
    const force = (1 - late) ** 1.3
    const pan = cue.random() * 2 - 1
    cue.air({
      at,
      length: 0.004 + 0.013 * t,
      attack: 0.00025,
      frequency: 3200 + 4200 * cue.random(),
      end: 1700,
      gain: (0.25 + 0.35 * cue.random()) * force,
      pan,
    }, 1.52)
    if (i % 3 !== 0) {
      continue
    }
    const frequency = 1200 + cue.random() * 1850
    cue.air({
      at,
      frequency: 4100,
      end: 800,
      attack: 0.0007,
      length: 0.013,
      gain: 0.13 * 0.62 * force,
      pan,
    }, 0.8)
    cue.tone({
      at: at + 0.002,
      frequency,
      end: frequency * 1.62,
      bend: 0.63,
      attack: 0.0024,
      length: 0.042,
      gain: 0.13 * force,
      pan,
      partials: [0.16, 0.045],
    })
  }
  cue.finish(0.095)
}
