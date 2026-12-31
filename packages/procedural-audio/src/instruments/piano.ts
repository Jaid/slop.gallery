import type {Instrument} from '../loop/Stage.ts'

import {register} from '../loop/harmony.ts'
import struckString from './struckString.ts'

/** Phrases of two to four slow notes on a piano with felt between its hammers and strings. */
const piano: Instrument = stage => {
  const {root} = stage
  const play = struckString(stage, {
    duration: 6.5,
    peak: 0.2,
    partials: frequency => [1, 0.4, 0.17, 0.07, 0.035, 0.015].map((level, index) => {
      const number = index + 1
      // Stiff strings ring a little sharp the higher the partial.
      return [frequency * number * Math.sqrt(1 + 0.0004 * number * number), level, (frequency > 400 ? 5 : 6.5) / number ** 0.75, 0.011]
    }),
  })
  stage.scatter(4.8, (own, time, gain) => {
    const pan = own.makeChild('pan').rollRadius(0.4)
    const notes = own.makeChild('notes').rollInteger(2, 4)
    let at = time
    for (let index = 0; index < notes; index++) {
      const touch = own.makeChild(['note', index])
      // A phrase begins low and goes on higher.
      const lowest = index ? (touch.makeChild('high').chance(35) ? 440 : 262) : 175
      play(register(root * touch.rollItem(stage.chord(at)), lowest), at, {
        gain: gain * touch.makeChild('touch').vary(0.8, 0.2),
        pan: pan + touch.makeChild('pan').rollRadius(0.15),
      })
      at += touch.makeChild('wait').vary(0.72, 0.3)
    }
  }, {least: 1})
}

export default piano
