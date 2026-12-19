import type {CueId} from './choice.ts'

import {chargePeak} from '../../gallery/fusion/charge.ts'
import {ramp} from '../../gallery/fusion/ramp.ts'
import {fusionPulse} from '../../gallery/fusion/timing.ts'
import {sampleRate} from './choice.ts'
import Cue from './Cue.ts'

const sides = [-1, 1]
/** E, B, E, G♯ and B, so the last notes lead into the ingredient latches. */
const brass = [82.407, 123.471, 164.814, 207.652, 246.942]
const motor = (p: number, t: number) => Math.tanh(2.14 * Math.sin(p + 0.73 * Math.sin(p * 2.5)) + 0.43 * Math.sin(p * 3.01) + 0.18 * Math.sin(11 * p + 1.3 * t))
const turn = Math.PI * 2
/** When the gate closes on Backwash’s bass, it opens on the spray. */
const gate = (t: number) => (0.5 + 0.5 * Math.cos(turn * (t * 2.32 + t * t * 1.5))) ** 1.7
/** The braid breaking into spray. Excite overlapping air cavities, alternating the polarity of successive pairs so neither strand builds up a pressure offset. */
function spray(cue: Cue) {
  const {left, right, peak, tail} = cue
  const count = Math.round((peak + tail) * 1610)
  for (let i = 0; i < count; i++) {
    const start = Math.floor(left.length * (i + cue.random()) / count)
    const time = start / sampleRate - peak
    const t = Math.max(0, time / tail)
    const ripple = 1 - gate(t)
    const fizz = ramp(-peak * 0.38, 0, time) * (0.069 + 0.39 * ripple) * (1 - 0.75 * t)
    const pitch = 235 + t * 1260 + 331 * ripple
    const frequency = pitch * 2 ** (cue.random() * 2.78 - 1.19)
    const gain = fizz * (i % 4 < 2 ? 1 : -1) * (0.28 + cue.random() ** 2)
    if (!gain) {
      continue
    }
    const pan = Math.sin(i * 2.4) * (0.19 + 0.8 * t)
    const a = gain * Math.sqrt(0.5 - pan * 0.5)
    const b = gain * Math.sqrt(0.5 + pan * 0.5)
    // Larger cavities hum lower and live longer.
    const decay = sampleRate * (0.0016 + 3.6 / frequency)
    const loss = Math.exp(-1 / decay)
    const angle = turn * frequency / sampleRate
    const feedback = 2 * loss * Math.cos(angle)
    let before = 0
    let here = Math.sin(angle)
    const end = Math.min(left.length, start + 7 * decay)
    for (let j = start; j < end; j++) {
      left[j] += a * here
      right[j] += b * here
      const next = feedback * here - loss * loss * before
      before = here
      here = next
    }
  }
}
/** A cloud of short, damped bubble resonances. Smaller bubbles ring higher and die sooner. */
function foam(cue: Cue, at: number, length: number, count: number, shape: (t: number) => [pitch: number, gain: number, pan: number]) {
  for (let i = 0; i < count; i++) {
    const t = (i + cue.random()) / count
    const [pitch, gain, pan] = shape(t)
    const frequency = pitch * 2 ** (cue.random() * 1.8 - 0.9)
    cue.tone({
      at: at + length * t,
      frequency,
      end: frequency * (1.07 + 0.37 * cue.random()),
      length: Math.min(0.13, (18 + 24 * cue.random()) / frequency),
      attack: 0.00055,
      gain: gain * (0.32 + cue.random() ** 2),
      pan,
    })
  }
}
/** Time zero for every score is the frame Vacuum snaps open, not when the stream first starts. */
const scores: Record<CueId, (cue: Cue) => void> = {
  backwash(cue) {
    const {peak, tail} = cue
    // Two bass strands converge on the snap. Each pulse comes back wetter than the last.
    for (const side of sides) {
      cue.wave({
        at: -peak * 0.9,
        length: peak * 0.9,
        attack: peak * 0.9 - 0.039,
        frequency: side < 0 ? 39 : 113,
        end: 91,
        gain: 0.26,
        pan: [side * 0.85, 0],
      }, (phase, t) => {
        const fold = Math.sin(phase * 2.01) * (4 - 3.6 * t)
        return Math.tanh(2.75 * Math.sin(phase + fold))
      })
    }
    cue.wave({
      at: 0,
      attack: 0.003,
      length: tail,
      frequency: 157,
      end: 41,
      bend: 0.195,
      gain: 1.26,
      release: 2.36,
    }, (phase, t) => {
      const growl = Math.sin(phase * 2.03) * Math.exp(-3.2 * t)
      return Math.tanh(2.2 * Math.sin(phase + 2.89 * growl)) * gate(t)
    })
    spray(cue)
    cue.finish(0.13)
  },
  cavitation(cue) {
    const {peak, tail} = cue
    // Air squeezed out of a deep column. A brief pressure null before the water closes over it.
    const draw = peak * 0.89
    for (const side of sides) {
      cue.air({
        at: -draw,
        length: draw - 0.025,
        attack: draw - 0.085,
        frequency: 1050,
        end: 155,
        gain: 1.5,
        pan: [side, 0],
      }, 1.4)
    }
    cue.tone({
      at: -draw,
      length: draw - 0.024,
      attack: draw - 0.07,
      frequency: 49,
      end: 199,
      bend: 2,
      gain: 0.33,
      partials: [0.35, 0.18],
    })
    foam(cue, -draw, draw - 0.102, 52, t => [160 + 280 * t, 0.14, (cue.random() - 0.5) * 1.6 * (1 - t)])
    cue.tone({
      at: 0,
      length: tail,
      attack: 0.003,
      frequency: 302,
      end: 41,
      bend: 0.16,
      gain: 1.18,
      release: 3.6,
      partials: [0.46, 0.2, 0.08],
    })
    cue.air({
      at: 0,
      length: 0.23,
      attack: 0.004,
      frequency: 1430,
      end: 125,
      gain: 1.75,
    }, 1.28)
    cue.tone({
      at: tail * 0.29,
      length: tail * 0.71,
      attack: tail * 0.09,
      frequency: 91,
      end: 49,
      gain: 0.49,
      release: 1.9,
      partials: [0.31, 0.07],
    })
    foam(cue, 0.008, tail * 0.86, 62, t => [154 + 890 * t ** 2, 0.24 - 0.1 * t, (2 * cue.random() - 1) * t])
    cue.finish(0.17)
  },
  prism(cue) {
    const draw = cue.peak * 0.88
    // Reversed bowed glass resolves to E major, the harmony the ingredient latches pick up.
    for (const [i, pitch] of [329.63, 493.88, 659.25, 830.61, 987.77, 1318.51].entries()) {
      const length = draw * (1 - i * 0.098)
      const side = i % 2 ? 1 : -1
      cue.tone({
        at: -length,
        length,
        attack: length - 0.035,
        frequency: pitch * (1 + side * 0.047),
        end: pitch,
        gain: 0.12 - 0.011 * i,
        pan: [side * 0.81, 0],
        rise: 1.65,
      })
      for (const [ratio, share] of [[1, 1], [2.019, 0.32], [3.77, 0.078]]) {
        cue.tone({
          at: i * 0.002,
          length: cue.tail * 0.87 / Math.sqrt(ratio),
          attack: 0.0019,
          frequency: pitch * ratio,
          gain: (0.3 - 0.035 * i) * share,
          release: 3.8,
          pan: [0, side * 0.78],
        })
      }
    }
    for (const [i, frequency] of [2637, 1975.5, 1661.22, 1318.5].entries()) {
      cue.tone({
        at: (0.19 + i * 0.117) * cue.tail,
        length: 0.22,
        attack: 0.002,
        frequency,
        gain: 0.045,
        pan: i % 2 ? -0.74 : 0.74,
      })
    }
    cue.finish(0.225)
  },
  flashboil(cue) {
    const {peak, tail} = cue
    // Wet grains get smaller and hotter as the jets rise. Vapor bursts out, then the hiss resolves into discrete spits.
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
    for (let i = 0; i < 93; i++) {
      const t = (i + cue.random()) / 93
      const at = tail * (0.045 + 0.84 * t ** 1.82)
      const pan = cue.random() * 2 - 1
      cue.air({
        at,
        length: 0.004 + 0.013 * t,
        attack: 0.00025,
        frequency: 3200 + 4200 * cue.random(),
        end: 1700,
        gain: 0.25 + 0.35 * cue.random(),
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
        gain: 0.13 * 0.62,
        pan,
      }, 0.8)
      cue.tone({
        at: at + 0.002,
        frequency,
        end: frequency * 1.62,
        bend: 0.63,
        attack: 0.0024,
        length: 0.042,
        gain: 0.13,
        pan,
        partials: [0.16, 0.045],
      })
    }
    cue.finish(0.095)
  },
  /** A brass section blooming from the fundamental to the high, brassy partials. The two sides approach the downbeat from opposite directions. */
  eventide(cue) {
    const {peak, tail} = cue
    for (const [i, pitch] of brass.entries()) {
      for (const side of sides) {
        const length = peak * (0.96 - i * 0.094)
        const gain = 0.28 / (1 + i * 0.36)
        const target = pitch * (1 + side * 0.004)
        cue.wave({
          at: -length,
          length: length - 0.019,
          frequency: pitch * (1 + side * 0.19),
          end: target,
          gain,
          attack: length - 0.081,
          rise: 1.73,
          pan: [side * 0.91, side * 0.24],
        }, (p, t) => Math.sin(p + t * 0.61 * Math.sin(p)))
        cue.wave({
          at: 0.002 * i,
          frequency: target * 0.97,
          end: target,
          length: tail,
          attack: 0.009,
          bend: 0.19,
          gain: gain * 2.4,
          release: 3.3,
          pan: [side * 0.23, side * 0.92],
        }, (p, t) => {
          const lip = Math.sin(p + (0.45 + 0.69 * Math.exp(-8 * t)) * Math.sin(p))
          return Math.tanh(lip * (1.42 + 1.36 * Math.exp(-7 * t)))
        })
      }
    }
    cue.tone({
      at: 0,
      frequency: 116,
      end: 41.2,
      bend: 0.14,
      attack: 0.003,
      length: 0.28,
      gain: 1.46,
      partials: [0.56, 0.26],
    })
    cue.wave({
      at: 0.34 * tail,
      frequency: 45,
      end: 41.2,
      attack: 0.12 * tail,
      length: 0.66 * tail,
      gain: 1.13,
      release: 2,
    }, p => Math.tanh(2.6 * Math.sin(p + 0.62 * Math.sin(2 * p))))
    cue.hall(0.22)
    cue.finish(0.18)
  },
  /** Individual magnets kick in closer and closer together. Air compressed into a crack, then ricochets. */
  railgun(cue) {
    const {peak, tail} = cue
    for (const side of sides) {
      cue.tone({
        at: -peak,
        frequency: 74,
        end: 1890,
        bend: 2.41,
        length: peak - 0.031,
        attack: peak - 0.106,
        gain: 0.19,
        fm: [1.503, 2.23],
        pan: [side, 0],
      })
      cue.air({
        at: 0.002,
        frequency: 4700,
        end: 191,
        bend: 0.65,
        gain: 2.02,
        length: 0.29,
        attack: 0.0017,
        pan: [0, side],
      }, 1.05)
    }
    for (let i = 0; i < 26; i++) {
      const t = i / 26
      const at = -peak * (0.85 * (1 - t) ** 1.91 + 0.05)
      cue.tone({
        at,
        frequency: 391 + t * 1240,
        end: 123,
        attack: 0.0007,
        length: 0.037,
        gain: 0.31,
        fm: [2.83, 1.78],
        pan: (i % 2 ? 1 : -1) * (1 - t),
      })
    }
    cue.tone({
      at: 0,
      frequency: 418,
      end: 38,
      bend: 0.18,
      length: 0.44,
      attack: 0.002,
      gain: 2.23,
      partials: [0.55, 0.27, 0.1],
    })
    for (const [i, part] of [0.095, 0.225, 0.39, 0.56, 0.71, 0.793].entries()) {
      const side = i % 2 ? -1 : 1
      cue.tone({
        at: tail * part,
        frequency: 2540 - i * 324,
        end: 228,
        length: 0.17,
        gain: 0.49 - i * 0.024,
        attack: 0.0012,
        fm: [1.716, 2.25],
        pan: [side * 0.94, side * -0.5],
      })
    }
    cue.hall(0.23)
    cue.finish(0.17)
  },
  /** A Shepard glissando. Partial amplitudes follow a bell over log frequency. New octaves enter from below and fall away again on the rebound. */
  continuum(cue) {
    const {peak, tail} = cue
    for (let octave = -4; octave <= 6; octave++) {
      const center = 164.814 * 2 ** octave
      const pan = Math.sin(octave * 2.4) * 0.71
      const weight = (position: number) => Math.exp(-(((position - 0.7) / 1.83) ** 2))
      cue.wave({
        at: -peak,
        length: peak,
        frequency: center / 8,
        end: center,
        attack: peak - 0.05,
        gain: 0.32,
        pan: [pan, 0],
      }, (p, t) => Math.sin(p) * weight(octave + t * 3 - 3))
      cue.wave({
        at: 0,
        length: tail,
        frequency: center,
        end: center / 8,
        attack: 0.016,
        release: 2.14,
        gain: 0.52,
        pan: [0, -pan],
      }, (p, t) => Math.sin(p) * weight(octave - t * 3))
    }
    cue.tone({
      at: 0,
      frequency: 82.4,
      length: tail * 0.59,
      attack: 0.003,
      release: 3.28,
      gain: 1.31,
      partials: [0.34, 0.29, 0.12, 0.18, 0.19, 0.083, 0.11],
    })
    for (const side of sides) {
      cue.tone({
        at: 0,
        frequency: 662 + 7 * side,
        end: 659.25,
        gain: 0.28,
        length: 0.279,
        attack: 0.003,
        pan: side * 0.81,
      })
    }
    cue.hall(0.19)
    cue.finish(0.23)
  },
  /** A supercharger overtone above uneven cylinder pulses. Two upshifts, a blast of exhaust and the falling pitch of the flyby. */
  redline(cue) {
    const {peak, tail} = cue
    for (let i = 0; i < 3; i++) {
      const t = i / 3
      cue.wave({
        at: peak * (t - 1),
        frequency: 42 + i * 29,
        end: 104 + i * 46,
        attack: 0.041,
        length: peak / 3,
        release: 0.15,
        gain: 0.26 + 0.14 * i,
        pan: [-0.85 + t, -0.56 + t],
      }, motor)
    }
    cue.tone({
      at: -peak,
      frequency: 245,
      end: 1960,
      gain: 0.18,
      bend: 1.76,
      attack: peak - 0.089,
      length: peak,
      pan: [-1, 0],
    })
    cue.wave({
      at: 0,
      frequency: 212,
      end: 47,
      bend: 0.51,
      length: tail,
      attack: 0.008,
      gain: 1.58,
      pan: [-0.26, 0.89],
      release: 2.4,
    }, motor)
    cue.air({
      at: 0,
      frequency: 3140,
      end: 132,
      gain: 2.48,
      length: 0.32,
      attack: 0.006,
      pan: [-0.4, 0.86],
    }, 0.9)
    cue.tone({
      at: 0.001,
      frequency: 1810,
      end: 269,
      attack: 0.006,
      length: tail,
      release: 3,
      gain: 0.47,
      pan: [0, 0.77],
      fm: [0.5, 0.69],
    })
    cue.air({
      at: tail * 0.38,
      frequency: 237,
      end: 1590,
      attack: 0.035,
      length: tail * 0.62,
      gain: 1.31,
      release: 2.45,
      pan: [0.47, 0.96],
    }, 0.8)
    cue.hall(0.29)
    cue.finish(0.18)
  },
}
/** Gains in dB for the short and long scores. Measured once on the deterministic voices at −22.5 LUFS over 400 ms, capped at −16.8 over 50 ms. */
const levels: Record<CueId, readonly [number, number]> = {
  backwash: [-14.3, -15.7],
  cavitation: [-14.2, -15.7],
  prism: [-7.9, -9.2],
  flashboil: [-10.1, -10.4],
  eventide: [-18.6, -18.4],
  railgun: [-19.5, -19.5],
  continuum: [-16.3, -17.6],
  redline: [-20.1, -21.5],
}

export function synthesize(id: CueId, length: number) {
  const peak = Math.round(length * chargePeak)
  const cue = new Cue(length, peak)
  scores[id](cue)
  const {left, right} = cue
  const gain = 10 ** (levels[id][Number(length > Math.round(fusionPulse * sampleRate))] / 20)
  const bed = new Float32Array(length)
  for (let i = 0; i < length; i++) {
    left[i] *= gain
    right[i] *= gain
    // Let the boom before the breath and the first latch through, dipping the rest of the portal under the accent.
    const age = i / length
    const time = (i - peak) / sampleRate
    const breath = ramp(0.055, 0.28, age) * (1 - ramp(0.72, 0.96, age))
    const dip = ramp(-0.09, -0.027, time) * (1 - ramp(-0.012, 0.055, time))
    bed[i] = 1 - (0.25 * breath + 0.32 * dip)
  }
  return {
    left,
    right,
    bed,
  }
}
