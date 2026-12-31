import type {Instrument} from '../loop/Stage.ts'

import {register} from '../loop/harmony.ts'
import {pitched} from '../loop/Tone.ts'

/** Singing bowls, rubbed rather than hit. Each of their tones is a pair that beats about once a second from one ear to the other. */
const bowls: Instrument = stage => {
  const {random, root} = stage
  const tone = pitched(frequency => {
    const beat = random.makeChild(['rim', Math.round(frequency)]).vary(0.95, 0.4)
    return stage.strike([
      {
        pan: 0.25,
        modes: [[frequency, 1, 15, 0.3], [frequency * 2.71 + beat * 1.4, 0.13, 7.5, 0.16], [frequency * 4.95, 0.035, 4, 0.09]],
      },
      {
        pan: -0.55,
        modes: [[frequency + beat, 0.62, 14, 0.3], [frequency * 2.71, 0.2, 8, 0.16]],
      },
    ], 12, {peak: 0.185})
  })
  stage.scatter(4.4, (own, time, gain) => {
    const note = own.makeChild('note').rollItem(stage.chord(time))
    stage.place(tone(register(root * note, 185)), time, {
      gain,
      pan: own.makeChild('pan').rollRadius(0.7),
    })
  })
}

export default bowls
