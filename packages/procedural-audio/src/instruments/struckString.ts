import type Stage from '../loop/Stage.ts'
import type {PlaceOptions} from '../loop/Stage.ts'

import {pitched} from '../loop/Tone.ts'

type StruckString = {
  /** seconds a note lasts */
  duration: number
  /** its partials from the fundamental on: hertz, level, seconds to die away by 60 dB and the time constant of the onset */
  partials: (frequency: number) => ReadonlyArray<readonly [frequency: number, level: number, decay: number, attack: number]>
  peak: number
}

/** where the partials sit around the string, from the fundamental on */
const spread = [0, 0.45, -0.45, 0.6, -0.6, 0.3]
/** the slow bloom of the room after it, of the lowest partials: how many hertz off each is, so it shimmers, and where it sits */
const bloom = [[0.23, 0.5], [-0.31, -0.5], [0.23, 0.25]] as const

/** Notes of a struck or plucked string in a room: the string itself, then a slow, soft bloom on the other side. */
export default function struckString(stage: Stage, {duration, partials, peak}: StruckString) {
  const near = pitched(frequency => stage.strike(partials(frequency).map((partial, index) => ({
    modes: [partial],
    pan: spread[index],
  })), duration, {peak}))
  const far = pitched(frequency => {
    const lowest = partials(frequency)
    return stage.strike(bloom.map(([off, pan], index) => {
      const [hertz, level, decay] = lowest[index]
      return {
        modes: [[hertz + off, level, decay * 1.9, 0.34]],
        pan,
      }
    }), duration * 1.35, {peak: peak * 0.34})
  })
  return (frequency: number, time: number, {gain = 1, pan = 0}: PlaceOptions) => {
    stage.place(near(frequency), time, {
      gain,
      pan,
    })
    stage.place(far(frequency), time + 0.04, {
      gain,
      pan: -pan,
    })
  }
}
