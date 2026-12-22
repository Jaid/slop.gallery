import type {EyeArrivalId} from '#src/eye_arrivals/choice.ts'
import type {EyeArrival} from '#src/eye_arrivals/index.ts'
import type {Voice} from 'procedural-audio'

import {noise, osc, scaleVoices, shiftVoices} from 'procedural-audio'

/** how the eye sounds as it pops in and as it vanishes, each as long as it is however long the eye takes */
export type ArrivalSound = {
  appear: () => Array<Voice>
  /** seconds into the pop-in’s sound at which it breaks out, which falls on the moment the eye does */
  breach: number
  leave: () => Array<Voice>
  /** seconds into the vanishing’s sound at which it goes under, which falls on the moment the painting has swallowed the eye */
  plunge: number
}

/** A bubble: a tone gliding from `from` to `to` hertz within `length` seconds, up as one rises, down as something sinks. */
const bubble = (delay: number, from: number, to: number, length: number, volume: number) => osc(from, length, volume, {
  endFrequency: to,
  attack: Math.min(0.006, length * 0.2),
  delay,
})
/** A tiny click of bright noise, like a blade of an iris. */
const tick = (delay: number, volume: number, frequency: number, q = 4) => noise(0.008, volume, {
  type: 'bandpass',
  frequency,
  q,
}, {
  attack: 0.0006,
  delay,
})
/** A puff of noise swelling and fading within `length` seconds round `frequency`. */
const puff = (delay: number, frequency: number, length: number, volume: number, q = 2) => noise(length, volume, {
  type: 'bandpass',
  frequency,
  q,
}, {
  attack: length * 0.45,
  delay,
})
/** the tones of a round skin struck, as shares of its lowest, how loud and how many seconds each rings */
const skin = [[1, 1, 0.42], [1.59, 0.5, 0.3], [2.14, 0.3, 0.22], [2.65, 0.17, 0.16]] as const
/** A stretched canvas struck at `delay`, its lowest tone at `frequency`, sagging a little as it rings, then flapping loose. */
const drum = (delay: number, frequency: number, volume: number): Array<Voice> => [
  noise(0.012, volume * 1.5, {
    type: 'highpass',
    frequency: 2200,
  }, {
    attack: 0.0006,
    delay,
  }),
  ...skin.map(([share, level, ring]) => osc(frequency * share * 1.05, ring, volume * level, {
    endFrequency: frequency * share * 0.98,
    attack: 0.002,
    delay,
  })),
  ...Array.from({length: 5}, (_, index) => noise(0.05, volume * 0.55 * 0.62 ** index, {
    type: 'lowpass',
    frequency: 1100 - index * 120,
    q: 0.8,
  }, {
    attack: 0.012,
    delay: delay + 0.03 + index * 0.067,
  })),
]
/** The sound with its pop-in and its vanishing as much louder or quieter as the factors have it, which bring all of them level to the ear, K-weighted. */
const leveled = ({appear, breach, leave, plunge}: ArrivalSound, factors: Record<'appear' | 'leave', number>): ArrivalSound => ({
  breach,
  plunge,
  appear: () => scaleVoices(appear(), factors.appear),
  leave: () => scaleVoices(leave(), factors.leave),
})

/** the sound made for each arrival, which it follows, never rolled on its own */
export const eyeArrivalVoices: Record<EyeArrivalId, ArrivalSound> = {
  /** Wet paint: a swell from below, a fat bloop and a splash as the eye breaks out, a plip as the neck of paint lets go of it and droplets pattering back; leaving, a rush of air, a kerplunk, the hole closing with a bloop and a few last bubbles. */
  liquid: leveled({
    breach: 0.17,
    plunge: 0.15,
    appear: () => [
      noise(0.24, 0.03, {
        type: 'lowpass',
        frequency: 260,
        endFrequency: 900,
        q: 0.8,
      }, {attack: 0.17}),
      osc(92, 0.17, 0.03, {
        endFrequency: 55,
        delay: 0.16,
      }),
      bubble(0.16, 150, 470, 0.15, 0.05),
      noise(0.2, 0.045, {
        type: 'bandpass',
        frequency: 1100,
        endFrequency: 3800,
        q: 0.8,
      }, {
        attack: 0.012,
        delay: 0.165,
      }),
      bubble(0.49, 520, 1280, 0.07, 0.022),
      noise(0.012, 0.03, {
        type: 'highpass',
        frequency: 3000,
      }, {delay: 0.49}),
      ...[[0.61, 1420], [0.7, 1890], [0.75, 1610], [0.86, 2280], [0.97, 1750]].map(([delay, frequency], index) => bubble(delay, frequency, frequency * 1.45, 0.035, 0.01 * 0.8 ** index)),
    ],
    leave: () => [
      noise(0.16, 0.03, {
        type: 'bandpass',
        frequency: 2600,
        endFrequency: 700,
        q: 1.1,
      }, {attack: 0.09}),
      noise(0.03, 0.06, {
        type: 'lowpass',
        frequency: 3500,
        endFrequency: 900,
      }, {
        attack: 0.001,
        delay: 0.08,
      }),
      bubble(0.09, 380, 75, 0.28, 0.07),
      noise(0.3, 0.035, {
        type: 'bandpass',
        frequency: 2400,
        endFrequency: 500,
        q: 0.7,
      }, {
        attack: 0.015,
        delay: 0.09,
      }),
      bubble(0.24, 170, 620, 0.13, 0.055),
      ...[[0.42, 480], [0.51, 610], [0.61, 540], [0.74, 760]].map(([delay, frequency], index) => bubble(delay, frequency, frequency * 1.7, 0.05, 0.016 * 0.75 ** index)),
    ],
  }, {
    appear: 0.5,
    leave: 0.37,
  }),
  /** Stretched canvas: it creaks ever tighter, then snaps like a drum’s skin and flaps loose; leaving, a thud against it, a short groan and the skin’s boom as it gives way. */
  canvas: leveled({
    breach: 0.44,
    plunge: 0.13,
    appear: () => [
      osc(110, 0.46, 0.011, {
        type: 'triangle',
        endFrequency: 265,
        attack: 0.34,
        filter: {
          type: 'lowpass',
          frequency: 700,
        },
      }),
      // Slipping and catching, ever quicker.
      ...Array.from({length: 11}, (_, index) => noise(0.022, 0.1 + 0.012 * index, {
        type: 'bandpass',
        frequency: 760 + 92 * index,
        q: 9,
      }, {
        attack: 0.002,
        delay: 0.02 + 0.4 * (index / 10) ** 0.62,
      })),
      ...drum(0.44, 148, 0.055),
    ],
    leave: () => [
      osc(150, 0.16, 0.05, {
        endFrequency: 70,
        attack: 0.002,
      }),
      noise(0.03, 0.05, {
        type: 'lowpass',
        frequency: 1500,
        endFrequency: 400,
      }, {attack: 0.001}),
      osc(120, 0.14, 0.024, {
        type: 'triangle',
        endFrequency: 215,
        attack: 0.09,
        filter: {
          type: 'lowpass',
          frequency: 700,
        },
      }),
      ...drum(0.13, 112, 0.06),
    ],
  }, {
    appear: 0.29,
    leave: 0.36,
  }),
  /** A submarine: a small plop as the eye peeks out, a sonar’s ping with its echoes while it looks around and a blow of air as it surfaces for good; leaving, a startled chirp, a plunk, a plip as it peeks once more, one low ping and a last glug. */
  periscope: leveled({
    breach: 0.04,
    plunge: 0.17,
    appear: () => [
      noise(0.05, 0.02, {
        type: 'lowpass',
        frequency: 700,
      }, {attack: 0.03}),
      bubble(0.03, 240, 640, 0.08, 0.045),
      osc(1480, 0.9, 0.013, {
        attack: 0.004,
        delay: 0.26,
      }),
      osc(1486, 0.9, 0.006, {
        attack: 0.004,
        delay: 0.26,
      }),
      osc(2960, 0.2, 0.0025, {
        attack: 0.002,
        delay: 0.26,
      }),
      osc(1478, 0.6, 0.004, {
        attack: 0.03,
        delay: 0.6,
      }),
      osc(1476, 0.45, 0.0017, {
        attack: 0.05,
        delay: 0.92,
      }),
      noise(0.32, 0.03, {
        type: 'bandpass',
        frequency: 900,
        endFrequency: 2600,
        q: 0.8,
      }, {
        attack: 0.09,
        delay: 0.98,
      }),
      bubble(1.04, 200, 600, 0.1, 0.045),
    ],
    leave: () => [
      osc(980, 0.06, 0.016, {
        endFrequency: 1480,
        attack: 0.004,
      }),
      noise(0.16, 0.03, {
        type: 'bandpass',
        frequency: 1800,
        endFrequency: 600,
        q: 1.1,
      }, {
        attack: 0.1,
        delay: 0.02,
      }),
      bubble(0.16, 420, 95, 0.18, 0.06),
      noise(0.16, 0.03, {
        type: 'lowpass',
        frequency: 2200,
        endFrequency: 400,
      }, {
        attack: 0.004,
        delay: 0.16,
      }),
      bubble(0.53, 300, 660, 0.05, 0.022),
      osc(1108.73, 0.6, 0.0085, {
        endFrequency: 1046.5,
        attack: 0.004,
        delay: 0.6,
      }),
      bubble(1.02, 210, 82, 0.17, 0.045),
    ],
  }, {
    appear: 0.57,
    leave: 0.58,
  }),
  /** A drain: water whirling round ever faster and higher until the eye pops out of it, then winding down; leaving, it gurgles down ever quicker, with a big glug and a last gulp. */
  whirlpool: leveled({
    breach: 0.34,
    plunge: 0.66,
    appear: () => [
      osc(70, 0.37, 0.016, {
        type: 'triangle',
        endFrequency: 210,
        attack: 0.28,
        filter: {
          type: 'lowpass',
          frequency: 900,
        },
      }),
      ...Array.from({length: 7}, (_, index) => puff(0.31 * (index / 7) ** 0.72, 380 * 1.25 ** index, 0.13 - 0.011 * index, 0.024 + 0.006 * index)),
      bubble(0.34, 260, 900, 0.11, 0.055),
      noise(0.1, 0.04, {
        type: 'bandpass',
        frequency: 900,
        endFrequency: 2600,
        q: 1,
      }, {
        attack: 0.006,
        delay: 0.34,
      }),
      ...[0.42, 0.5, 0.6, 0.72, 0.87, 1.05].map((delay, index) => puff(delay, 1350 * 0.8 ** index, 0.1 + 0.022 * index, 0.034 * 0.68 ** index)),
    ],
    leave: () => [
      ...Array.from({length: 9}, (_, index) => puff(0.6 * (index / 9) ** 0.78, 420 * 1.14 ** index, 0.13 - 0.007 * index, 0.024 + 0.004 * index)),
      ...[[0.2, 300], [0.29, 250], [0.36, 380], [0.42, 280], [0.47, 340], [0.52, 260], [0.56, 420], [0.6, 310]].map(([delay, frequency], index) => bubble(delay, frequency, frequency * 1.75, 0.055, 0.016 + 0.002 * index)),
      bubble(0.65, 310, 76, 0.18, 0.07),
      noise(0.08, 0.04, {
        type: 'lowpass',
        frequency: 1300,
        endFrequency: 300,
      }, {
        attack: 0.004,
        delay: 0.65,
      }),
      bubble(0.84, 115, 350, 0.09, 0.05),
    ],
  }, {
    appear: 0.48,
    leave: 0.45,
  }),
  /** A camera’s lens, muffled inside the painting at first and clearing up as the lids open, seven blades fanning out quicker and quicker, hunting for its focus, snapping in and handing over to the beam’s own tone; leaving, the blades close and a hologram powers down behind the closing lids to a deep thoom. */
  eyelid: leveled({
    breach: 0.24,
    plunge: 0.3,
    appear: () => [
      osc(200, 0.13, 0.03, {
        endFrequency: 460,
        attack: 0.02,
      }),
      noise(0.25, 0.034, {
        type: 'lowpass',
        frequency: 250,
        endFrequency: 1700,
        q: 0.7,
      }, {attack: 0.18}),
      osc(560, 0.27, 0.014, {
        type: 'triangle',
        endFrequency: 820,
        attack: 0.1,
        filter: {
          type: 'lowpass',
          frequency: 350,
          endFrequency: 1900,
        },
      }),
      ...Array.from({length: 7}, (_, index) => tick(0.23 + 0.19 * (index / 6) ** 0.68, 0.034 * (1 - 0.07 * index), 4600 + 270 * index)),
      osc(820, 0.21, 0.0085, {
        type: 'triangle',
        endFrequency: 1520,
        attack: 0.04,
        delay: 0.25,
        filter: {
          type: 'lowpass',
          frequency: 2600,
        },
      }),
      // Past its focus and back onto it.
      osc(1520, 0.13, 0.007, {
        type: 'triangle',
        endFrequency: 1300,
        attack: 0.03,
        delay: 0.46,
        filter: {
          type: 'lowpass',
          frequency: 2600,
        },
      }),
      tick(0.54, 0.018, 4200),
      noise(0.006, 0.04, {
        type: 'highpass',
        frequency: 4500,
      }, {
        attack: 0.0005,
        delay: 0.62,
      }),
      osc(2350, 0.05, 0.0075, {
        attack: 0.001,
        delay: 0.62,
      }),
      // The two tones the beam flickers between.
      osc(1318.51, 0.42, 0.0018, {
        attack: 0.02,
        delay: 0.62,
      }),
      osc(1330.51, 0.42, 0.0018, {
        attack: 0.02,
        delay: 0.62,
      }),
    ],
    leave: () => [
      ...Array.from({length: 5}, (_, index) => tick(0.17 * (index / 4) ** 1.4, 0.024 * (1 - 0.1 * index), 5600 - 300 * index)),
      osc(1400, 0.36, 0.017, {
        type: 'triangle',
        endFrequency: 62,
        attack: 0.01,
        filter: {
          type: 'lowpass',
          frequency: 5000,
          endFrequency: 280,
        },
      }),
      noise(0.32, 0.04, {
        type: 'bandpass',
        frequency: 3200,
        endFrequency: 220,
        q: 2,
      }, {attack: 0.02}),
      osc(86, 0.36, 0.055, {
        endFrequency: 38,
        attack: 0.004,
        delay: 0.28,
      }),
      osc(172, 0.12, 0.02, {
        endFrequency: 72,
        delay: 0.28,
      }),
      noise(0.025, 0.045, {
        type: 'lowpass',
        frequency: 900,
      }, {
        attack: 0.001,
        delay: 0.3,
      }),
      noise(0.004, 0.034, {
        type: 'highpass',
        frequency: 3500,
      }, {delay: 0.37}),
    ],
  }, {
    appear: 0.67,
    leave: 0.54,
  }),
}

/** The pop-in and the vanishing of a voicing of the gaze for the arrival: its sound, each begun as late after the eye begins to move as has the sound break out right as the eye does and go under right as the painting has swallowed it. */
export function arrivalVoicing({breach, id, plunge}: EyeArrival): Pick<ArrivalSound, 'appear' | 'leave'> {
  const sound = eyeArrivalVoices[id]
  return {
    appear: () => shiftVoices(sound.appear(), breach - sound.breach),
    leave: () => shiftVoices(sound.leave(), plunge - sound.plunge),
  }
}
