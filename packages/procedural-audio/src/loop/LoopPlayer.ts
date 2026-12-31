import type {AudioOutput} from '../playVoices.ts'
import type Loop from './base/Loop.ts'
import type {Levels, PrepareOptions} from './base/Loop.ts'
import type {GlideOptions} from './Tempo.ts'

import LoopBuffers from './LoopBuffers.ts'
import LoopRun from './LoopRun.ts'
import Tempo from './Tempo.ts'

export type LoopPlayerOptions<Part extends string = string> = {
  /** how loud each part sounds, by default every one as it is */
  levels?: Levels<Part>
  /** the second it starts at, 0 by default */
  position?: number
  /** how many times as fast and as high it plays, 1 by default */
  rate?: number
}

function checkRate(rate: number) {
  if (!(Number.isFinite(rate) && rate > 0)) {
    throw new RangeError('A loop can only play at a rate above 0. Pause it to hold it still.')
  }
}

/**
 * Plays a loop round and round on an output, live: pause it, scrub through it, let its speed glide, change the levels of its parts and have another loop cross over, all without a click.
 * It mixes every part into a buffer of its own once it is first heard, stereo at 32 bits, which takes 23 mb per minute at 48 kHz, and keeps those of the loop it plays, so seeking costs next to nothing.
 * It never touches the output or its context: a suspended context holds it where it is.
 */
export default class LoopPlayer<Part extends string = string, Source extends Loop<Part> = Loop<Part>> {
  private buffers: LoopBuffers<Part, Source>
  /** where it goes on from while paused, in seconds */
  private held: number
  private levels: Levels<Part>
  private readonly output: AudioOutput
  private run?: LoopRun<Part>
  /** the rate it plays at or glides to */
  private speed: number
  /** given up once anything else is to be played */
  private swapping?: AbortController
  /** how fast it plays by the clock of the context, while it does */
  private tempo?: Tempo
  /** the loop being prepared to cross over to */
  private upcoming?: LoopBuffers<Part, Source>

  constructor(output: AudioOutput, loop: Loop<Part> & Source, {levels, position = 0, rate = 1}: LoopPlayerOptions<Part> = {}) {
    checkRate(rate)
    this.output = output
    this.buffers = new LoopBuffers(output.context, loop)
    this.levels = levels ?? Object.fromEntries(loop.parts.map(part => [part, 1])) as Levels<Part>
    this.speed = rate
    this.held = this.wrap(position)
  }

  get loop() {
    return this.buffers.loop
  }

  get playing() {
    return Boolean(this.run)
  }

  /** the second of the loop that is heard now, by the context’s own clock, to move a playhead or a picture along with */
  get position() {
    return this.run?.position ?? this.held
  }

  /** how many times as fast and as high it plays now, also in the middle of a glide */
  get rate() {
    return this.tempo?.rate ?? this.speed
  }

  /** Falls silent for good, unless it is played again, and gives up a loop it still prepares. */
  dispose() {
    this.swapping?.abort()
    this.upcoming = undefined
    this.pause()
  }

  /** Fades out and stays where it is. A glide is over by the time it goes on. */
  pause() {
    if (!this.run) {
      return
    }
    this.held = this.run.stop()
    this.run = undefined
    this.tempo = undefined
  }

  /** Goes on from where it is; does nothing while already playing. A part not mixed yet joins once it is, see {@link prepare}. */
  play() {
    if (this.run) {
      return
    }
    this.tempo = new Tempo(this.output.context, this.speed)
    this.begin(this.held, this.tempo)
  }

  /** Mixes everything heard at its levels ahead, giving the page a turn in between, so all of it is there as soon as it plays. */
  prepare(options?: PrepareOptions) {
    return this.buffers.prepare(this.levels, options)
  }

  /** Jumps to `position` seconds, going round at either end, paused or not. While playing, what is there is heard right away, so it follows a scrubbing pointer. */
  seek(position: number) {
    this.held = this.wrap(position)
    const {run, tempo} = this
    if (run && tempo) {
      this.begin(this.held, tempo)
      run.stop()
    }
  }

  /** Glides to other levels. A part turned up from silence joins in where the loop has got to, at once if it has been heard before. */
  setLevels(levels: Levels<Part>) {
    this.levels = levels
    this.run?.setLevels(levels)
  }

  /** Changes to `loop` right away, by default at the same second. Parts not mixed yet join once they are. */
  setLoop(loop: Source, position = this.position) {
    this.swapping?.abort()
    this.swapping = undefined
    this.buffers = this.buffersOf(loop)
    this.upcoming = undefined
    this.seek(position)
  }

  /** Changes how many times as fast and as high it plays, at once or gliding there over so many `seconds`, from wherever another glide has got to. Does nothing if it already plays or glides to that rate. While paused, there is nothing to glide. */
  setRate(rate: number, glide?: GlideOptions) {
    checkRate(rate)
    if (rate === this.speed) {
      return
    }
    this.speed = rate
    this.tempo?.change(rate, glide)
    this.run?.follow()
  }

  /** Plays on while `loop` is prepared, then crosses over to it at the same second. Resolves to whether it did: anything it is changed to meanwhile goes first. */
  async swap(loop: Source) {
    this.swapping?.abort()
    const swapping = new AbortController
    this.swapping = swapping
    this.upcoming = this.buffersOf(loop)
    try {
      await this.upcoming.prepare(this.levels, swapping)
    } catch (error) {
      if (swapping.signal.aborted) {
        return false
      }
      throw error
    }
    // It may have been given up in the very moment it was ready.
    if (swapping.signal.aborted) {
      return false
    }
    this.setLoop(loop)
    return true
  }

  private begin(position: number, tempo: Tempo) {
    this.run = new LoopRun(this.output, this.buffers, tempo, this.levels, position)
  }

  /** What is mixed of `loop` already, if it is the one that plays or the one to cross over to. */
  private buffersOf(loop: Source) {
    return [this.buffers, this.upcoming].find(buffers => buffers?.loop === loop) ?? new LoopBuffers(this.output.context, loop)
  }

  private wrap(position: number) {
    const {length, sampleRate} = this.loop
    const seconds = length / sampleRate
    return (position % seconds + seconds) % seconds
  }
}
