import type {AudioOutput} from '../playVoices.ts'
import type Loop from './base/Loop.ts'
import type {Levels} from './base/Loop.ts'
import type LoopBuffers from './LoopBuffers.ts'
import type Tempo from './Tempo.ts'

import {clamp} from 'math'

import {lead} from './Tempo.ts'

const fadeIn = 0.025
const fadeOut = 0.035
/** the time constant in seconds a level glides to a new one with */
const glide = 0.012

/** A loop playing on from one position until it is stopped, as fast as its tempo has it. Every part is a source of its own that goes round natively, so nothing has to keep it going, with a gain of its own, so levels change without mixing anything again. A part not mixed yet joins once it is, so nothing holds up the page. */
export default class LoopRun<Part extends string> {
  private readonly buffers: LoopBuffers<Part, Loop<Part>>
  private readonly bus: GainNode
  /** whether parts are being mixed to join */
  private catchingUp = false
  private readonly context: BaseAudioContext
  /** how far its tempo had come when it started */
  private readonly departure: number
  /** the sample of the loop it started at */
  private readonly from: number
  private readonly lanes: ReadonlyMap<Part, GainNode>
  /** gives up mixing parts once stopped */
  private readonly leaving = new AbortController
  private levels: Levels<Part>
  private readonly sources = new Map<Part, AudioBufferSourceNode>
  private readonly start: number
  private stopped = false
  private readonly tempo: Tempo

  constructor({context, master}: AudioOutput, buffers: LoopBuffers<Part, Loop<Part>>, tempo: Tempo, levels: Levels<Part>, position: number) {
    this.context = context
    this.buffers = buffers
    this.tempo = tempo
    this.levels = levels
    this.from = Math.round(position * buffers.loop.sampleRate)
    this.start = this.soon()
    this.departure = tempo.travelAt(this.start)
    this.bus = context.createGain()
    // Source start and automation can round to adjacent samples; silence must precede onset.
    this.bus.gain.value = 0
    this.bus.gain.setValueAtTime(0, this.start)
    this.bus.gain.linearRampToValueAtTime(1, this.start + fadeIn)
    this.bus.connect(master)
    this.lanes = new Map(buffers.loop.parts.map(part => {
      const lane = context.createGain()
      lane.gain.value = buffers.get(part) ? levels[part] ?? 0 : 0
      lane.connect(this.bus)
      return [part, lane]
    }))
    this.fill(this.start)
  }

  /** the second of the loop that is heard now */
  get position() {
    return this.placeAt(this.context.currentTime) / this.buffers.loop.sampleRate
  }

  /** How many samples of the loop make one of the output’s at normal speed. */
  private get ratio() {
    return this.buffers.loop.sampleRate / this.context.sampleRate
  }

  /** Goes along with a change of its tempo. */
  follow() {
    for (const {playbackRate} of this.sources.values()) {
      this.tempo.follow(playbackRate, this.ratio)
    }
  }

  setLevels(levels: Levels<Part>) {
    this.levels = levels
    // A part that was silent has to be there before it is turned up.
    this.fill(this.soon())
    for (const part of this.sources.keys()) {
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
    for (const source of this.sources.values()) {
      source.stop(from + fadeOut)
    }
    this.release()
    return this.placeAt(from) / this.buffers.loop.sampleRate
  }

  /** Mixes the parts turned up that are not there yet between frames, one after the other, each joining where the loop has got to. */
  private async catchUp() {
    if (this.catchingUp) {
      return
    }
    this.catchingUp = true
    try {
      for (let part = this.missing(); part !== undefined; part = this.missing()) {
        await this.buffers.prepare({[part]: 1} as Levels<Part>, this.leaving)
        if (this.stopped) {
          return
        }
        // It may have been started meanwhile, along with other levels.
        if (this.sources.has(part)) {
          continue
        }
        this.sound(part, this.buffers.get(part)!, this.soon())
        this.glideTo(part)
      }
    } finally {
      this.catchingUp = false
    }
  }

  /** Starts every part turned up that is mixed and lets the others catch up. */
  private fill(time: number) {
    for (const part of this.lanes.keys()) {
      const buffer = this.buffers.get(part)
      if (this.levels[part] && buffer && !this.sources.has(part)) {
        this.sound(part, buffer, time)
      }
    }
    this.catchUp().catch((error: unknown) => {
      if (!this.stopped) {
        throw error
      }
    })
  }

  /** Glides to the level of `part`. */
  private glideTo(part: Part) {
    this.lanes.get(part)!.gain.setTargetAtTime(this.levels[part] ?? 0, this.context.currentTime + lead, glide)
  }

  private missing() {
    return this.buffers.loop.parts.find(part => this.levels[part] && !this.sources.has(part))
  }

  /** the sample of the loop heard at `time` */
  private placeAt(time: number) {
    const travel = Math.max(0, this.tempo.travelAt(time) - this.departure)
    return (this.from + travel * this.ratio) % this.buffers.loop.length
  }

  /** Lets go of the output once everything has ended. */
  private release() {
    if (this.stopped && !this.sources.size) {
      this.bus.disconnect()
    }
  }

  /** the next moment something can begin smoothly, on a sample of the output, so nothing has to be interpolated at normal speed */
  private soon() {
    const {currentTime, sampleRate} = this.context
    return Math.ceil((currentTime + lead) * sampleRate) / sampleRate
  }

  private sound(part: Part, buffer: AudioBuffer, time: number) {
    const {context, sources} = this
    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = true
    this.tempo.drive(source.playbackRate, time, this.ratio)
    source.connect(this.lanes.get(part)!)
    sources.set(part, source)
    source.addEventListener('ended', () => {
      source.disconnect()
      sources.delete(part)
      this.release()
    }, {once: true})
    source.start(time, this.placeAt(time) / context.sampleRate)
  }
}
