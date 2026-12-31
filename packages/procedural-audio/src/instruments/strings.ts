import type {Instrument} from '../loop/Stage.ts'

import {register} from '../loop/harmony.ts'
import {spectrum} from '../loop/section.ts'
import {pitched} from '../loop/Tone.ts'

/** Three string players swelling and fading on the notes of the chord. */
const strings: Instrument = stage => {
  const {random, root} = stage
  const tone = pitched(frequency => stage.section({
    frequency,
    seats: [-0.55, 0, 0.45],
    detune: 7,
    vibrato: 0.0035,
    harmonics: spectrum(frequency, (hertz, number) => number ** -1.15 / (1 + (hertz / 950) ** 3)),
  }, 8.5, random.makeChild(['bow', Math.round(frequency)]), {
    crest: 0.46,
    rms: 0.05,
  }))
  stage.scatter(1.9, (own, time, gain, index) => {
    // the chord by the time the note is loudest
    const note = own.makeChild('note').rollItem(stage.chord(time + 3.9))
    stage.place(tone(register(root * note, index % 3 ? 196 : 123)), time, {
      gain,
      pan: (index % 2 ? 1 : -1) * own.makeChild('pan').vary(0.45, 0.3),
    })
  })
}

export default strings
