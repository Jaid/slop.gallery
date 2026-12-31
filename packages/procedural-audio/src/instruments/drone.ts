import type {Instrument} from '../loop/Stage.ts'

import {pitched} from '../loop/Tone.ts'

/** seconds after which a held tone would have died away, long after any loop */
const held = 1e6
/** The root and its fifth an octave below, held and beating slowly, in the middle, as wide bass sounds weak. Its overtones carry it over small speakers. */
const drone: Instrument = stage => {
  const {random, root} = stage
  const tone = pitched(frequency => {
    const beat = random.makeChild(['beat', Math.round(frequency)]).vary(0.17, 0.07)
    const modes = [1, 0.6, 0.27, 0.11, 0.04].flatMap((level, index) => {
      const number = index + 1
      return [[frequency * number, level, held, 0.4] as const, [frequency * number + beat * number, level * 0.7, held, 0.4] as const]
    })
    return stage.strike([{modes}], 11, {
      crest: 0.5,
      rms: 0.075,
    })
  })
  stage.scatter(3.9, (own, time, gain, index) => {
    stage.place(tone(root * (index % 3 === 2 ? 0.75 : 0.5)), time, {
      gain,
      pan: own.makeChild('pan').rollRadius(0.22),
    })
  })
}

export default drone
