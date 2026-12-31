import type {Instrument} from '../loop/Stage.ts'

import {register} from '../loop/harmony.ts'
import struckString from './struckString.ts'

/** Runs through the chord across two octaves, up or down. */
const harp: Instrument = stage => {
  const {root} = stage
  const play = struckString(stage, {
    duration: 4.5,
    peak: 0.15,
    partials: frequency => [1, 0.46, 0.2, 0.07, 0.025].map((level, index) => [frequency * (index + 1), level, (frequency > 500 ? 3 : 4) / (index + 1) ** 0.6, 0.006]),
  })
  stage.scatter(6.4, (own, time, gain) => {
    const notes = stage.chord(time).map(note => register(root * note, 220)).toSorted((a, b) => a - b)
    const run = [...notes, ...notes.map(frequency => frequency * 2)].slice(0, own.makeChild('notes').rollInteger(4, 6))
    if (own.makeChild('down').chance(35)) {
      run.reverse()
    }
    const gap = own.makeChild('gap').vary(0.21, 0.06)
    const side = own.makeChild('side').rollBoolean() ? 1 : -1
    for (const [index, frequency] of run.entries()) {
      play(frequency, time + index * gap + own.makeChild(['late', index]).rollRadius(0.018), {
        gain: gain * own.makeChild(['touch', index]).vary(0.78, 0.2),
        pan: side * (index / run.length - 0.4),
      })
    }
  }, {least: 1})
}

export default harp
