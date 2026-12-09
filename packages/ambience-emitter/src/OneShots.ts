import {loopLength, whiteNoise} from 'procedural-audio'

/** how a {@link OneShots.swell} sounds besides its pitch */
export type SwellOptions = {
  /** seconds it takes to rise to full volume, by default a third of the swell */
  attack?: number
  /** the pitch it glides to by its end */
  endFrequency?: number
  /** seconds before its end from which it dies away, holding its volume until then, like a held note; by default it dies away right after its attack */
  release?: number
  type?: OscillatorType
  /** how fast (per second) and how far (in hertz) the pitch wavers */
  vibrato?: readonly [rate: number, depth: number]
}
/** how a {@link OneShots.sweep} sounds besides its volume */
export type SweepOptions = {
  /** the filter the noise passes, a band-pass by default */
  filter?: BiquadFilterType
  /** the hertz the filter is tuned to, a curve spread evenly over the sweep */
  frequencies: ArrayLike<number>
  /** how loud it is, a curve of shares of its volume spread evenly over the sweep, which had best start at 0; it falls silent over one more of its steps after its end */
  levels: ArrayLike<number>
  q?: number
  /** how many identical filters the noise passes in a row, each one steepening the slope by 12 dB per octave */
  stages?: number
}
/** how a source of a subclass’s own that {@link OneShots.play} sounds rises, dies away and reaches the output */
export type PlayOptions = {
  /** seconds it takes to rise to full volume, by default 4 ms */
  attack?: number
  /** where in its buffer a buffer source starts */
  offset?: number
  /** seconds before its end from which it dies away, holding its volume until then, like a held note; by default it dies away right after its attack */
  release?: number
  /** the node the source reaches the envelope through, such as a filter or the last of a chain of them, by default the source itself */
  through?: AudioNode
}

const silence = 0.00001
/** seconds a sweep’s noise runs on after its levels have fallen silent: a context starts a curve late whose start was already over by the time it got it, at its current time */
const sweepSlack = 0.1

/**
 * Sounds that play once and are gone, like a drop, a crackle, a moan, a gust, a rendered sound or one of a loop’s own making, all into the same node: straight onto an ambient loop, or along a flyby, which carries them past the listener. Each is scheduled on the clock of the context with an envelope of its own and releases its nodes when it ends.
 */
export default class OneShots {
  /** when the last of them scheduled so far ends, in the context’s seconds */
  end = 0
  private readonly context: BaseAudioContext
  private readonly output: AudioNode

  constructor(context: BaseAudioContext, output: AudioNode) {
    this.context = context
    this.output = output
  }

  /** A short burst of band-passed noise; a longer `attack` blows it in softly, like a breath. */
  burst(start: number, duration: number, volume: number, frequency: number, q = 1, attack?: number) {
    const source = this.context.createBufferSource()
    source.buffer = whiteNoise(this.context)
    // A burst that outlasts the shared noise goes round it, which has no audible seam.
    source.loop = duration > loopLength
    const filter = new BiquadFilterNode(this.context, {
      type: 'bandpass',
      frequency,
      Q: q,
    })
    source.connect(filter)
    this.envelope(source, start, duration, volume, {
      attack,
      offset: Math.random() * Math.max(0, loopLength - duration),
      through: filter,
    })
  }

  /** A sine sweeping from `frequency` to `endFrequency` as it decays. */
  chirp(start: number, duration: number, volume: number, frequency: number, endFrequency = frequency) {
    const oscillator = this.context.createOscillator()
    oscillator.frequency.setValueAtTime(frequency, start)
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration)
    this.envelope(oscillator, start, duration, volume)
  }

  /**
   * A one-shot of a subclass’s own making, like a tone through formants or one oscillator modulating another: `source`, built in the context of these one-shots, sounds from `start` for `duration` seconds, rising to `volume` and dying away like every other one-shot, and is released once it has ended along with the node it sounds `through`.
   * Whatever else it is made of, like a modulator, the subclass starts and stops itself.
   */
  play(source: AudioScheduledSourceNode, start: number, duration: number, volume: number, options?: PlayOptions) {
    this.envelope(source, start, duration, volume, options)
  }

  /** `buffer` played once at `volume`, `rate` times as fast and as high, like a sound rendered ahead with `ringBuffer` of procedural-audio. */
  sample(start: number, buffer: AudioBuffer, volume: number, rate = 1) {
    const source = this.context.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    const level = new GainNode(this.context, {gain: volume})
    source.connect(level).connect(this.output)
    source.start(start)
    this.release(source, [level], start + buffer.duration / rate)
  }

  /** Noise through a filter whose tuning and level follow curves over `duration`, like a gust swelling and falling as it blows past. */
  sweep(start: number, duration: number, volume: number, {filter = 'bandpass', frequencies, levels, q = 1, stages = 1}: SweepOptions) {
    const source = this.context.createBufferSource()
    source.buffer = whiteNoise(this.context)
    source.loop = true
    const tuning = Float32Array.from(frequencies)
    const filters = Array.from({length: stages}, () => {
      const stage = new BiquadFilterNode(this.context, {
        type: filter,
        frequency: tuning[0],
        Q: q,
      })
      stage.frequency.setValueCurveAtTime(tuning, start, duration)
      return stage
    })
    // One more step down to silence, as part of the curve: an event of its own right after it would overlap a curve started late.
    const steps = Math.max(1, levels.length - 1)
    const envelope = new GainNode(this.context, {gain: 0})
    envelope.gain.setValueCurveAtTime(Float32Array.from([...Array.from(levels, level => level * volume), 0]), start, duration * (steps + 1) / steps)
    let tail: AudioNode = source
    for (const stage of filters) {
      tail = tail.connect(stage)
    }
    tail.connect(envelope).connect(this.output)
    source.start(start, Math.random() * loopLength)
    const end = start + duration * (steps + 1) / steps + sweepSlack
    source.stop(end)
    this.release(source, [...filters, envelope], end)
  }

  /** A voice that rises slowly and dies away while gliding from `frequency` to its `endFrequency`, like a moan or a hoot, or holds on until its `release`, like a whistled note. */
  swell(start: number, duration: number, volume: number, frequency: number, {attack = duration / 3, endFrequency = frequency, release, type = 'sine', vibrato}: SwellOptions = {}) {
    const oscillator = new OscillatorNode(this.context, {type})
    oscillator.frequency.setValueAtTime(frequency, start)
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration)
    if (vibrato) {
      const [rate, depth] = vibrato
      const wobble = new OscillatorNode(this.context, {frequency: rate})
      const amount = new GainNode(this.context, {gain: depth})
      wobble.connect(amount).connect(oscillator.frequency)
      wobble.addEventListener('ended', () => {
        wobble.disconnect()
        amount.disconnect()
      }, {once: true})
      wobble.start(start)
      wobble.stop(start + duration + 0.01)
    }
    this.envelope(oscillator, start, duration, volume, {
      attack,
      release,
    })
  }

  private envelope(source: AudioScheduledSourceNode, start: number, duration: number, volume: number, {attack = 0.004, offset, release, through = source}: PlayOptions = {}) {
    const envelope = this.context.createGain()
    envelope.gain.value = 0
    envelope.gain.setValueAtTime(0, start)
    // capped so ticks shorter than the attack still decay instead of the fade-out being scheduled before the fade-in
    const rise = Math.min(attack, duration * 0.8)
    envelope.gain.linearRampToValueAtTime(volume, start + rise)
    if (release !== undefined) {
      // Held at its volume until it is let go of, never before it has risen.
      envelope.gain.setValueAtTime(volume, Math.max(start + rise, start + duration - release))
    }
    envelope.gain.exponentialRampToValueAtTime(silence, start + duration)
    through.connect(envelope).connect(this.output)
    if (source instanceof AudioBufferSourceNode) {
      source.start(start, offset)
    } else {
      source.start(start)
    }
    source.stop(start + duration + 0.01)
    this.release(source, through === source ? [envelope] : [through, envelope], start + duration + 0.01)
  }

  /** Lets go of `source` and the `nodes` it sounds through once it ends, which it does by `end`. */
  private release(source: AudioScheduledSourceNode, nodes: ReadonlyArray<AudioNode>, end: number) {
    source.addEventListener('ended', () => {
      source.disconnect()
      for (const node of nodes) {
        node.disconnect()
      }
    }, {once: true})
    this.end = Math.max(this.end, end)
  }
}
