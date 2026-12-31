import type {Instrument} from '../loop/Stage.ts'

import {register} from '../loop/harmony.ts'
import {pitched} from '../loop/Tone.ts'

const held = 1e6
/** Nearly pure tones, like a wet finger on the rim of a glass, kept below 1 kHz. */
const glass: Instrument = stage => {
  const {random, root} = stage
  const tone = pitched(frequency => {
    const beat = random.makeChild(['glass', Math.round(frequency)]).vary(0.6, 0.25)
    return stage.strike([
      {
        pan: 0.15,
        modes: [[frequency, 1, held, 0.5]],
      },
      {
        pan: -0.65,
        modes: [[frequency + beat, 0.35, held, 0.5], [frequency * 2, 0.05, held, 0.5]],
      },
    ], 7, {
      crest: 0.45,
      rms: 0.033,
    })
  })
  stage.scatter(2.7, (own, time, gain) => {
    const note = own.makeChild('note').rollItem(stage.chord(time + 3))
    stage.place(tone(register(root * note, 466)), time, {
      gain,
      pan: own.makeChild('pan').rollRadius(0.8),
    })
  })
}

export default glass
