import type {Levels, MixOptions} from './base/Loop.ts'

import Loop from './base/Loop.ts'

export type SampleLoopOptions = {
  /** the second the loop ends at, by default that of the samples */
  end?: number
  /** seconds over which the end of a stretch turns into its beginning, 0.01 by default, or none for the whole, which is taken to come round by itself */
  fade?: number
  /** samples per second, 48 000 by default; a buffer brings its own */
  sampleRate?: number
  /** the second the loop begins at, 0 by default */
  start?: number
}

/** The samples from one to another, joined over so many: the end crosses over to what leads up to the beginning, or else the beginning from what comes after the end. Where there is neither, both ends fade to silence. */
function joined(samples: Float32Array, from: number, to: number, join: number) {
  const loop = samples.slice(from, to)
  const {length} = loop
  const leads = from >= join
  const follows = to + join <= samples.length
  for (let index = 0; index < join; index++) {
    // Equal power, as the two have little to do with each other.
    const angle = (index + 0.5) / join * Math.PI / 2
    const [falling, rising] = [Math.cos(angle), Math.sin(angle)]
    const last = length - join + index
    if (leads) {
      loop[last] = loop[last] * falling + samples[from - join + index] * rising
    } else if (follows) {
      loop[index] = loop[index] * rising + samples[to + index] * falling
    } else {
      loop[index] *= rising
      loop[last] *= falling
    }
  }
  return loop
}

/** Finished samples as a loop of a single part, `sound`: a recording, a `Canvas` that loops or anything else rendered ahead, one channel for both ears or one for each. */
export default class SampleLoop extends Loop<'sound'> {
  readonly length: number
  readonly parts = ['sound'] as const
  readonly sampleRate: number
  private readonly channels: ReadonlyArray<Float32Array>

  constructor(samples: AudioBuffer | ReadonlyArray<Float32Array>, {end, fade, sampleRate = 48_000, start = 0}: SampleLoopOptions = {}) {
    super()
    const [channels, rate] = 'getChannelData' in samples ? [Array.from({length: samples.numberOfChannels}, (_, index) => samples.getChannelData(index)), samples.sampleRate] : [samples, sampleRate]
    const whole = channels[0].length
    const from = Math.round(start * rate)
    const to = end === undefined ? whole : Math.round(end * rate)
    if (!(from >= 0 && from < to && to <= whole)) {
      throw new RangeError('A loop has to begin before it ends, both within its samples.')
    }
    this.sampleRate = rate
    this.length = to - from
    const stretch = from > 0 || to < whole
    const join = Math.min(Math.round((fade ?? (stretch ? 0.01 : 0)) * rate), Math.floor(this.length / 2))
    this.channels = channels.map(channel => (join ? joined(channel, from, to, join) : channel.subarray(from, to)))
  }

  isPrepared(_levels?: Levels<'sound'>) {
    return true
  }

  mix({sound: level = 0}: Levels<'sound'>, {count = this.length, start = 0, stride = 1}: MixOptions = {}): [left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>] {
    const {channels: [left, right = left], length} = this
    const mixed: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] = [new Float32Array(count), new Float32Array(count)]
    let place = (start % length + length) % length
    for (let index = 0; index < count; index++) {
      mixed[0][index] = left[place] * level
      mixed[1][index] = right[place] * level
      place = (place + stride) % length
    }
    return mixed
  }

  async prepare() {}
}
