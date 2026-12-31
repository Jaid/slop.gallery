import type Loop from './base/Loop.ts'
import type {Levels, PrepareOptions} from './base/Loop.ts'

import takeTurns from './takeTurns.ts'

/** seconds of a part mixed at once, which takes a few milliseconds at most */
const slice = 0.5

/** The parts of a loop as buffers of a context, each mixed when it is first heard, a slice at a time between frames, and kept from then on, so the loop can start anywhere at once. */
export default class LoopBuffers<Part extends string, Source extends Loop<Part>> {
  readonly loop: Source
  private readonly buffers = new Map<Part, AudioBuffer>
  private readonly context: BaseAudioContext
  /** the parts being mixed and how many samples of each there are so far, which whoever goes on with them picks up */
  private readonly unfinished = new Map<Part, {
    buffer: AudioBuffer
    mixed: number
  }>

  constructor(context: BaseAudioContext, loop: Source) {
    this.context = context
    this.loop = loop
  }

  /** The buffer of a part, once it is mixed. */
  get(part: Part) {
    return this.buffers.get(part)
  }

  /** Mixes every part heard at `levels` that is not yet. */
  async prepare(levels: Levels<Part>, {signal}: PrepareOptions = {}) {
    const {length, parts, sampleRate} = this.loop
    const count = Math.ceil(slice * sampleRate)
    for (const part of parts) {
      if (!levels[part] || this.buffers.has(part)) {
        continue
      }
      const alone = {[part]: 1} as Levels<Part>
      await this.loop.prepare(alone, {signal})
      // Someone else may have been faster.
      if (this.buffers.has(part)) {
        continue
      }
      const pause = takeTurns(signal)
      const progress = this.unfinished.get(part) ?? {
        // At the output’s rate, played at the ratio between the two: Chromium cuts off a buffer of a higher rate that is played slowly.
        buffer: this.context.createBuffer(2, length, this.context.sampleRate),
        mixed: 0,
      }
      this.unfinished.set(part, progress)
      while (progress.mixed < length) {
        const channels = this.loop.mix(alone, {
          count: Math.min(count, length - progress.mixed),
          start: progress.mixed,
        })
        for (const [index, channel] of channels.entries()) {
          progress.buffer.getChannelData(index).set(channel, progress.mixed)
        }
        progress.mixed += channels[0].length
        await pause()
      }
      this.buffers.set(part, progress.buffer)
      this.unfinished.delete(part)
    }
  }
}
