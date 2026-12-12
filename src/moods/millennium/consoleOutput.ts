import type {Reverberation} from '#src/lib/audio/transformers/reverberation.ts'

import {inRoom} from '#src/lib/audio/transformers/reverberation.ts'

/** the hall a console of the late nineties puts everything in: long, dull and close */
const hall: Reverberation = {
  decay: 2.2,
  predelay: 0.03,
  brightness: [4200, 1400],
  early: [[0.021, 0.3], [0.043, 0.2]],
  wet: 0.3,
}
/** above which the console’s sound chip keeps next to nothing, in Hz: its samples play at half the rate of a CD or less */
const ceiling = 6800

/** What a console of the late nineties plays a loop back through, between its `level` and the output: its sound chip’s soft highs and its hall. Returns the last node before the output. */
export default function consoleOutput(level: AudioNode, context: BaseAudioContext): AudioNode {
  const soften = [0, 1].map(() => new BiquadFilterNode(context, {
    type: 'lowpass',
    frequency: ceiling,
    Q: 0.6,
  }))
  level.connect(soften[0]).connect(soften[1])
  return inRoom(soften[1], context, hall)
}
