import type {CanvasVoice} from 'procedural-audio'

import {smoothstep} from 'math'
import {Canvas} from 'procedural-audio'

import {sampleRate} from './choice.ts'

/** Rolls that repeat with every cue. The scores are composed on them, so they never change. */
function rolls() {
  let seed = 0x17_AC_12_35
  return () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4_294_967_296
  }
}

/** A short, repeatable stereo cue. Time is relative to the snap, in seconds. All voices sum before metering or changing gain. No audio files or live nodes to reschedule on a seek. */
export default class Cue extends Canvas {
  /** how long it rings on past the first introduction, in seconds */
  readonly linger: number
  readonly peak: number
  /** the time from the snap to the first introduction, in seconds */
  readonly tail: number

  constructor(length: number, peak: number, ring: number) {
    super({
      length: length + ring,
      origin: peak / sampleRate,
      random: rolls(),
      sampleRate,
    })
    this.linger = ring / sampleRate
    this.peak = peak / sampleRate
    this.tail = (length - peak) / sampleRate
  }

  /** An empty cue as long as this one, with the same snap and the same rolls from the start. */
  override blank() {
    return new Cue(Math.round((this.peak + this.tail) * sampleRate), Math.round(this.peak * sampleRate), Math.round(this.linger * sampleRate))
  }

  /** Short, decorrelated reflections. From the first introduction on, all of it gives way to the ingredients, without ever stopping short. */
  finish(room: number) {
    const {left, linger, peak, right, tail} = this
    for (let i = 0; i < left.length; i++) {
      left[i] += room * ((right[i - 1121] ?? 0) - 0.53 * (left[i - 2557] ?? 0))
      right[i] += room * ((left[i - 1439] ?? 0) - 0.47 * (right[i - 3167] ?? 0))
    }
    for (let i = 0; i < left.length; i++) {
      const time = (i + 1) / sampleRate
      const gone = Math.max(0, time - peak - tail) / linger
      const edge = smoothstep(0, 0.018, i / sampleRate) * (1 - gone) ** 2
      left[i] *= edge
      right[i] *= edge
    }
  }

  /** An early return on each side and a diffuse stereo tail. Write backward so the later returns don’t feed themselves. */
  hall(wet: number) {
    const {left, right} = this
    for (let i = left.length - 1; i >= 0; i--) {
      left[i] += wet * ((right[i - 2161] ?? 0) - 0.62 * (left[i - 3989] ?? 0) + 0.47 * (right[i - 5987] ?? 0) - 0.31 * (right[i - 8861] ?? 0))
      right[i] += wet * ((left[i - 2689] ?? 0) - 0.73 * (right[i - 4319] ?? 0) + 0.53 * (left[i - 6317] ?? 0) - 0.34 * (left[i - 8053] ?? 0))
    }
  }

  /** A note held until the first introduction doesn’t stop there. It rings on, dying away at the pace it has. */
  protected override voice(voice: CanvasVoice, sample: Parameters<Canvas['voice']>[1]) {
    const {at, length} = voice
    super.voice({
      ...voice,
      rings: at < this.tail && at + length > this.tail - 1e-6,
    }, sample)
  }
}
