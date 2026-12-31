import type {Instrument} from '../loop/Stage.ts'

import {levelLayers} from '../loop/Tone.ts'
import {ring} from '../ringing.ts'

/** the pitches of the stones as ratios to the root, and how loud each is */
const stones = [[1, 0.085], [1.5, 0.06], [2, 0.053], [3, 0.034], [4, 0.024], [6, 0.016]] as const
/** Large stones ringing slowly into each other, each beating softly and followed by an echo from the other side. */
const stone: Instrument = stage => {
  const {random, root, sampleRate} = stage
  const tones = stones.map(([ratio, rms], index) => {
    const frequency = root * ratio
    const decay = 11 - index * 0.8
    const beat = random.makeChild(['drift', index]).vary(0.57, 0.34)
    // The two tones beating against each other lean to opposite sides, those of the lowest stone only a little.
    const width = index ? 1 : 0.6
    const halves = [
      {
        side: 0.2 * width,
        modes: [[frequency, 1, decay], [frequency * 3.007, 0.085, decay * 0.65]],
      },
      {
        side: -0.65 * width,
        modes: [[frequency + beat, 0.47, decay * 0.86], [frequency * 2.002, 0.21, decay * 0.79]],
      },
    ] as const
    return stage.tone(decay, () => levelLayers(halves.map(({modes, side}) => ({
      samples: ring(sampleRate, [{modes}], [[0, 0, 1]])[0],
      side,
    })), {
      crest: 0.44,
      rms,
    }))
  })
  stage.scatter(2.24, (own, time, gain, index) => {
    const pick = own.makeChild('mode').rollItem(index % 2 ? [1, 2, 3, 4, 5] : [0, 0, 1, 2])
    const pan = own.makeChild('pan').rollRadius(pick < 2 ? 0.36 : 0.75)
    stage.place(tones[pick], time, {
      gain,
      pan,
    })
    stage.place(tones[pick], time + 0.093, {
      gain: gain * 0.29,
      pan: -pan,
    })
  }, {settle: 3})
}

export default stone
