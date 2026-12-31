import type {AudioOutput} from '../playVoices.ts'
import type SoundLoop from './SoundLoop.ts'
import type {Levels} from './SoundLoop.ts'

import {clamp} from 'math'

/** seconds of sound kept scheduled ahead, enough to play on while the page is busy */
const lookahead = 1
/** seconds until a change is heard: a context has already rendered what follows its current time, so nothing would begin smoothly any sooner */
const lead = 0.025
const fadeIn = 0.025
const fadeOut = 0.035
/** the time constant in seconds a level glides to a new one with */
const glide = 0.012
/** seconds of sound in a scheduled buffer, roughly */
const piece = 0.25
/** How many samples of a loop to schedule at once, `ratio` of which make one of the output’s: about a {@link piece}, but always a whole number of the output’s, as a seam between two of those would crackle. */
function chunkFor(sampleRate: number, ratio: number) {
  const least = Math.round(piece * sampleRate)
  for (let chunk = least; chunk < 2 * least; chunk++) {
    const samples = chunk / ratio
    if (Math.abs(samples - Math.round(samples)) < 1e-6) {
      return chunk
    }
  }
  return least
}

/** A loop playing on from one position at one speed until it is stopped. Every part has a gain of its own, so levels change without mixing anything again, and joins once its notes are rendered, so nothing holds up the page. Call {@link schedule} a few times per second. */
export default class LoopRun<Part extends string> {
  private readonly bus: GainNode
  /** samples per scheduled buffer */
  private readonly chunk: number
  private readonly context: BaseAudioContext
  private readonly from: number
  private readonly lanes: ReadonlyMap<Part, GainNode>
  /** gives up preparing parts once stopped */
  private readonly leaving = new AbortController
  private levels: Levels<Part>
  private readonly loop: SoundLoop<Part>
  /** how far each part is scheduled, in samples since the start */
  private readonly next = new Map<Part, number>
  /** the parts being prepared to join */
  private readonly preparing = new Set<Part>
  private readonly rate: number
  private readonly sources = new Set<AudioBufferSourceNode>
  private readonly start: number
  private stopped = false

  constructor({context, master}: AudioOutput, loop: SoundLoop<Part>, levels: Levels<Part>, position: number, rate: number) {
    this.context = context
    this.loop = loop
    this.levels = levels
    this.rate = rate
    this.chunk = chunkFor(loop.sampleRate, loop.sampleRate * rate / context.sampleRate)
    this.from = Math.round(position * loop.sampleRate)
    // On a sample of the output, so nothing has to be interpolated at the normal speed.
    this.start = Math.ceil((context.currentTime + lead) * context.sampleRate) / context.sampleRate
    this.bus = context.createGain()
    // Source start and automation can round to adjacent samples; silence must precede onset.
    this.bus.gain.value = 0
    this.bus.gain.setValueAtTime(0, this.start)
    this.bus.gain.linearRampToValueAtTime(1, this.start + fadeIn)
    this.bus.connect(master)
    this.lanes = new Map(loop.parts.map(part => {
      const lane = context.createGain()
      lane.gain.value = loop.isPrepared({[part]: 1} as Levels<Part>) ? levels[part] ?? 0 : 0
      lane.connect(this.bus)
      return [part, lane]
    }))
    this.schedule()
  }

  /** the second of the loop that is heard now */
  get position() {
    return this.positionAt(this.context.currentTime)
  }

  /** Schedules what has come within the {@link lookahead}. */
  schedule() {
    const {chunk, context, loop, rate, start} = this
    const {sampleRate} = loop
    const ratio = sampleRate * rate / context.sampleRate
    const elapsed = this.elapsedAt(context.currentTime)
    const until = elapsed + lookahead * rate * sampleRate
    // Whatever a page too busy for too long has missed stays silent.
    const current = Math.floor(elapsed / chunk) * chunk
    // A little at a time, so scrubbing stays cheap and the rest follows with the next calls.
    const most = Math.ceil(2 * Math.max(1, rate)) * chunk
    for (const [part, lane] of this.lanes) {
      if (!this.levels[part]) {
        continue
      }
      if (!loop.isPrepared({[part]: 1} as Levels<Part>)) {
        this.prepare(part)
        continue
      }
      let next = Math.max(this.next.get(part) ?? 0, current)
      const stop = Math.min(until, next + most)
      for (; next < stop; next += chunk) {
        // On a sample of the output, whatever adding up fractions made of it.
        const when = Math.round((start + next / (sampleRate * rate)) * context.sampleRate) / context.sampleRate
        const late = Math.max(0, context.currentTime - when) * ratio
        // Half a sample of the output less, so no rounding makes it overlap the next one by a sample.
        const duration = (chunk - ratio / 2) / context.sampleRate - late
        if (duration <= 0) {
          continue
        }
        // One more sample to interpolate toward at other speeds.
        const channels = loop.mix({[part]: 1} as Levels<Part>, {
          count: chunk + 1,
          start: this.from + next,
        })
        // At the output’s rate, played at the ratio between the two: Chromium cuts off a buffer of a higher rate that is played slowly.
        const buffer = context.createBuffer(2, chunk + 1, context.sampleRate)
        for (const [index, channel] of channels.entries()) {
          buffer.getChannelData(index).set(channel)
        }
        const source = context.createBufferSource()
        source.buffer = buffer
        source.playbackRate.value = ratio
        source.connect(lane)
        this.sources.add(source)
        source.addEventListener('ended', () => {
          source.disconnect()
          this.sources.delete(source)
          this.release()
        }, {once: true})
        source.start(when, late, duration)
      }
      this.next.set(part, next)
    }
  }

  setLevels(levels: Levels<Part>) {
    this.levels = levels
    // A part that was silent has to be there before it is turned up.
    this.schedule()
    for (const part of this.lanes.keys()) {
      this.glideTo(part)
    }
  }

  /** Fades out while another run started now fades in, and returns the second of the loop it is heard until. */
  stop() {
    this.stopped = true
    this.leaving.abort()
    const from = this.context.currentTime + lead
    const {gain} = this.bus
    gain.cancelAndHoldAtTime(from)
    // A ramp begins at the event before it, which would be the end of the fade-in, however long ago, and jump.
    gain.setValueAtTime(clamp((from - this.start) / fadeIn, 0, 1), from)
    gain.linearRampToValueAtTime(0, from + fadeOut)
    for (const source of this.sources) {
      source.stop(from + fadeOut)
    }
    this.release()
    return this.positionAt(from)
  }

  /** samples of the loop played by `time` */
  private elapsedAt(time: number) {
    return Math.max(0, time - this.start) * this.rate * this.loop.sampleRate
  }

  /** Glides to the level of `part`, unless it is still to join. */
  private glideTo(part: Part) {
    if (!this.preparing.has(part)) {
      this.lanes.get(part)!.gain.setTargetAtTime(this.levels[part] ?? 0, this.context.currentTime + lead, glide)
    }
  }

  private positionAt(time: number) {
    const {length, sampleRate} = this.loop
    return (this.from + this.elapsedAt(time)) % length / sampleRate
  }

  /** Renders the notes of `part` between frames, then lets it join. */
  private prepare(part: Part) {
    if (this.preparing.has(part)) {
      return
    }
    this.preparing.add(part)
    this.loop.prepare({[part]: 1} as Levels<Part>, this.leaving).then(() => {
      if (this.stopped) {
        return
      }
      this.preparing.delete(part)
      this.schedule()
      this.glideTo(part)
    }).catch((error: unknown) => {
      if (!this.stopped) {
        throw error
      }
    })
  }

  /** Lets go of the output once everything has ended. */
  private release() {
    if (this.stopped && !this.sources.size) {
      this.bus.disconnect()
    }
  }
}
