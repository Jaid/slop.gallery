import type {Instrument} from '../loop/Stage.ts'

import {register} from '../loop/harmony.ts'
import {spectrum} from '../loop/section.ts'
import {pitched} from '../loop/Tone.ts'

const formant = (frequency: number, center: number, width: number) => Math.exp(-(((frequency - center) / width) ** 2))
/** a vowel between “oo” and “ah”: its formants stay where they are, whatever is sung */
const vowel = (frequency: number) => formant(frequency, 390, 240) + 0.42 * formant(frequency, 840, 260) + 0.05 * formant(frequency, 2300, 300) + 0.02
/** Three voices without words. */
const choir: Instrument = stage => {
  const {random, root} = stage
  const tone = pitched(frequency => stage.section({
    frequency,
    seats: [0.45, 0, -0.55],
    detune: 11,
    vibrato: 0.006,
    harmonics: spectrum(frequency, (hertz, number) => number ** -0.5 * vowel(hertz)),
  }, 7.5, random.makeChild(['voice', Math.round(frequency)]), {
    crest: 0.42,
    rms: 0.045,
  }))
  stage.scatter(2.3, (own, time, gain, index) => {
    const note = own.makeChild('note').rollItem(stage.chord(time + 3.2))
    stage.place(tone(register(root * note, index % 3 === 2 ? 160 : 233)), time, {
      gain,
      pan: (index % 2 ? -1 : 1) * own.makeChild('pan').vary(0.4, 0.3),
    })
  })
}

export default choir
