import type {AudioOutput} from '../playVoices.ts'
import type SoundLoop from './SoundLoop.ts'
import type {Levels} from './SoundLoop.ts'
import type {StableSeed} from 'stable-random'

import LoopRun from './LoopRun.ts'

export type LoopPlayerOptions<Part extends string = string> = {
  levels: Levels<Part>
  /** the second it starts at, 0 by default */
  position?: number
  /** how many times as fast and as high it plays, 1 by default */
  rate?: number
}

/** milliseconds between looks at whether more has to be scheduled */
const interval = 80

/**
 * Plays a {@link SoundLoop} round and round on an output, live: pause it, scrub through it, change its speed and the levels of its parts and let another take cross over, all without a click.
 * It never touches the output or its context: a suspended context holds it where it is.
 */
export default class LoopPlayer<Part extends string = string> {
  private current: SoundLoop<Part>
  /** where it goes on from while paused, in seconds */
  private held: number
  private levels: Levels<Part>
  private readonly output: AudioOutput
  private run?: LoopRun<Part>
  private speed: number
  /** the take being prepared to cross over to */
  private swapping?: AbortController
  private timer?: ReturnType<typeof setInterval>

  constructor(output: AudioOutput, loop: SoundLoop<Part>, {levels, position = 0, rate = 1}: LoopPlayerOptions<Part>) {
    this.output = output
    this.current = loop
    this.levels = levels
    this.speed = rate
    this.held = this.wrap(position)
  }

  get loop() {
    return this.current
  }

  get playing() {
    return Boolean(this.run)
  }

  /** the second of the loop that is heard now, by the context’s own clock, to move a playhead or a picture along with */
  get position() {
    return this.run?.position ?? this.held
  }

  get rate() {
    return this.speed
  }

  /** Falls silent for good, unless it is played again, and gives up a take it still prepares. */
  dispose() {
    this.swapping?.abort()
    this.pause()
  }

  /** Fades out and stays where it is. */
  pause() {
    if (!this.run) {
      return
    }
    this.held = this.run.stop()
    this.run = undefined
    clearInterval(this.timer)
  }

  /** Goes on from where it is; does nothing while already playing. */
  play() {
    if (this.run) {
      return
    }
    this.begin(this.held)
    this.timer = setInterval(() => this.run?.schedule(), interval)
  }

  /** Crosses over to another take of its loop, see {@link swap}. */
  reroll(seed?: StableSeed) {
    return this.swap(this.current.reroll(seed))
  }

  /** Jumps to `position` seconds, going round at either end, paused or not. While playing, what is there is heard right away, so it follows a scrubbing pointer. */
  seek(position: number) {
    this.held = this.wrap(position)
    this.restart(this.held)
  }

  /** Glides to other levels. A part turned up from silence joins in at once. */
  setLevels(levels: Levels<Part>) {
    this.levels = levels
    this.run?.setLevels(levels)
  }

  /** Changes to `loop` right away, by default at the same second. Notes not {@link SoundLoop.prepare prepared} yet are rendered as they are due. */
  setLoop(loop: SoundLoop<Part>, position = this.position) {
    this.swapping?.abort()
    this.swapping = undefined
    this.current = loop
    this.seek(position)
  }

  setRate(rate: number) {
    if (rate === this.speed) {
      return
    }
    const {position} = this
    this.speed = rate
    this.restart(position)
  }

  /** Plays on while `loop` is prepared, then crosses over to it at the same second. Resolves to whether it did: anything it is changed to meanwhile goes first. */
  async swap(loop: SoundLoop<Part>) {
    this.swapping?.abort()
    const swapping = new AbortController
    this.swapping = swapping
    try {
      await loop.prepare(this.levels, swapping)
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

  private begin(position: number) {
    this.run = new LoopRun(this.output, this.current, this.levels, position, this.speed)
  }

  private restart(position: number) {
    const {run} = this
    if (run) {
      this.begin(position)
      run.stop()
    }
  }

  private wrap(position: number) {
    const seconds = this.current.length / this.current.sampleRate
    return (position % seconds + seconds) % seconds
  }
}
