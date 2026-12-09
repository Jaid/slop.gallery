import type {AudioOutput, Flyby} from 'procedural-audio'

import {atContextTime, flybyPath, loopLength, swayCurve, whiteNoise} from 'procedural-audio'

import OneShots from './OneShots.ts'

/** the least and the most of something that varies at random */
export type Range = readonly [number, number]

/** a looping noise bed through one filter, its level swaying by smooth random modulation */
export type NoiseBed = {
  /** how fast (per second) and how far up (in cents) the filter’s frequency wanders along a smooth random curve, so a narrow band moves like wind instead of standing like a whistle */
  drift?: readonly [rate: number, cents: number]
  filter: BiquadFilterType
  frequency: number
  q?: number
  /** how many identical filters the noise passes in a row, each one steepening the slope by 12 dB per octave */
  stages?: number
  /** how fast (per second) and how deep (0–1) the level sways */
  sway?: readonly [rate: number, depth: number]
  volume: number
}
/** a held tone, optionally doubled a few hertz higher so the two beat against each other, its level swaying like a {@link NoiseBed}’s */
export type ToneBed = {
  /** how many hertz above `frequency` a second oscillator plays */
  beat?: number
  frequency: number
  sway?: readonly [rate: number, depth: number]
  type?: OscillatorType
  volume: number
}
export type AmbienceLoopOptions = {
  /** overall level */
  gain?: number
  id: string
  title: string
}
type Graph = {
  bus: GainNode
  context: BaseAudioContext
  level: GainNode
  /** the last node before the output, which stopping disconnects */
  outlet: AudioNode
  scheduledUntil: number
  /** the one-shots that sound on the loop itself */
  shots: OneShots
  sources: Set<AudioScheduledSourceNode>
  timer: ReturnType<typeof setInterval>
}

/** how far ahead one-shots are scheduled, in seconds */
const lookahead = 0.25
const scheduleInterval = 80

/**
 * An endlessly looping ambient sound, synthesized live with Web Audio: subclasses declare looping {@link NoiseBed}s and held {@link ToneBed}s and scatter one-shots like {@link chirp}, {@link burst}, {@link swell}, {@link sweep}, {@link sample} and their own, which they {@link play}, over each scheduling window, on the loop itself or along a {@link flyby}, which carries them past the listener.
 * Constructing one makes no sound; {@link start} builds its graph on an output, where it sounds centered unless a subclass routes it elsewhere, like an `AmbienceEmitter` through a panner. Nothing of it is prerecorded or seeded: every start sounds a little different.
 */
export default abstract class AmbienceLoop {
  readonly gain: number
  readonly id: string
  readonly title: string
  private graph?: Graph
  private level = 1

  constructor({id, title, gain = 1}: AmbienceLoopOptions) {
    this.id = id
    this.title = title
    this.gain = gain
  }

  /** the looping beds, read whenever the loop starts */
  protected get beds(): ReadonlyArray<NoiseBed> {
    return []
  }

  /** the context the loop sounds in while it plays, for the nodes of a one-shot of a subclass’s own, see {@link play}, or for buffers it renders ahead, like with `ringBuffer` of procedural-audio */
  protected get context() {
    return this.graph!.context
  }

  get playing() {
    return Boolean(this.graph)
  }

  /** the held tones, read whenever the loop starts */
  protected get tones(): ReadonlyArray<ToneBed> {
    return []
  }

  /** A short burst of band-passed noise on the loop itself, see {@link OneShots.burst}. */
  protected burst(...shot: Parameters<OneShots['burst']>) {
    this.graph!.shots.burst(...shot)
  }

  /** A sine sweeping as it decays on the loop itself, see {@link OneShots.chirp}. */
  protected chirp(...shot: Parameters<OneShots['chirp']>) {
    this.graph!.shots.chirp(...shot)
  }

  /**
   * Something passing the listener by from `start` for `duration` seconds, in the context’s time, like a bird overhead: the one-shots it returns are heard from wherever it is by then, swelling as it comes closer, the air taking their highs with the distance, crossing from one ear to the other and falling in pitch as it passes, see `flybyPath` of `procedural-audio`.
   * Its nodes are released once the last of them has reached the listener. The one-shots belong to the loop as it plays now: let go of them when it stops.
   */
  protected flyby(start: number, duration: number, course: Flyby) {
    const {bus, context} = this.graph!
    const path = flybyPath(context, start, duration, course)
    path.travel.connect(bus)
    const shots = new OneShots(context, path.level)
    const release = () => {
      // One-shots scheduled meanwhile ring on past what was known when the wait began, and take as long to get here as the longest way.
      const rungOut = Math.max(path.end, shots.end + path.travel.delayTime.maxValue)
      if (context.currentTime < rungOut) {
        atContextTime(context, rungOut, release)
        return
      }
      for (const node of [path.level, path.absorption, path.panner, path.travel]) {
        node.disconnect()
      }
    }
    atContextTime(context, path.end, release)
    return shots
  }

  /** A one-shot of a subclass’s own making, built in the loop’s {@link context}, on the loop itself, see {@link OneShots.play}. */
  protected play(...shot: Parameters<OneShots['play']>) {
    this.graph!.shots.play(...shot)
  }

  /** Connects the loop’s level to the output, returning the last node before it. A plain loop goes straight through, centered. */
  protected route(level: GainNode, _context: BaseAudioContext): AudioNode {
    return level
  }

  /** A buffer played once on the loop itself, see {@link OneShots.sample}. */
  protected sample(...shot: Parameters<OneShots['sample']>) {
    this.graph!.shots.sample(...shot)
  }

  /** Random event times averaging `rate` per second within `from`–`until`. A Poisson process has no memory, so consecutive windows need no shared state. */
  protected *scatter(rate: number, from: number, until: number) {
    for (let time = from - Math.log(1 - Math.random()) / rate; time < until; time -= Math.log(1 - Math.random()) / rate) {
      yield time
    }
  }

  /** Schedules the one-shots that fall within `from`–`until`; the default loop has only beds. A window may start later than the last one ended, when timers were held back. */
  protected schedule(_from: number, _until: number) {}

  /** How loud the loop sounds, 0–1 of its {@link gain}, approaching it with `smoothing` as its time constant in seconds. Kept while stopped, for the next start. */
  setLevel(level: number, smoothing = 0.3) {
    this.level = level
    this.graph?.level.gain.setTargetAtTime(this.gain * level, this.graph.context.currentTime, smoothing)
  }

  /** Starts sounding on `output`, rising with `smoothing` as its time constant in seconds, or at once at 0; does nothing while already playing. */
  start(output: AudioOutput, smoothing = 0.2) {
    if (this.graph) {
      return
    }
    const {context, master} = output
    const level = new GainNode(context, {gain: this.gain * this.level})
    const bus = new GainNode(context, {gain: 0})
    bus.gain.setTargetAtTime(1, context.currentTime, smoothing)
    bus.connect(level)
    const outlet = this.route(level, context)
    outlet.connect(master)
    const graph: Graph = {
      bus,
      context,
      level,
      outlet,
      scheduledUntil: context.currentTime,
      shots: new OneShots(context, bus),
      sources: new Set,
      timer: setInterval(() => this.tick(graph), scheduleInterval),
    }
    this.graph = graph
    for (const bed of this.beds) {
      this.loopBed(graph, bed)
    }
    for (const tone of this.tones) {
      this.holdTone(graph, tone)
    }
    this.tick(graph)
  }

  /** Fades out and releases every node. */
  stop(fade = 0.1) {
    const {graph} = this
    if (!graph) {
      return
    }
    this.graph = undefined
    clearInterval(graph.timer)
    const now = graph.context.currentTime
    graph.bus.gain.cancelScheduledValues(now)
    graph.bus.gain.setTargetAtTime(0, now, fade / 4)
    for (const source of graph.sources) {
      source.stop(now + fade)
    }
    atContextTime(graph.context, now + fade + lookahead + 0.1, () => graph.outlet.disconnect())
  }

  /** Noise through a filter that follows curves on the loop itself, see {@link OneShots.sweep}. */
  protected sweep(...shot: Parameters<OneShots['sweep']>) {
    this.graph!.shots.sweep(...shot)
  }

  /** A voice that rises slowly and dies away while gliding, or holds on until its release, on the loop itself, see {@link OneShots.swell}. */
  protected swell(...shot: Parameters<OneShots['swell']>) {
    this.graph!.shots.swell(...shot)
  }

  /** a random value within `range` */
  protected vary(range: Range) {
    return range[0] + Math.random() * (range[1] - range[0])
  }

  private holdTone(graph: Graph, tone: ToneBed) {
    const level = this.swayingLevel(graph, tone.volume, tone.sway)
    level.connect(graph.bus)
    for (const frequency of tone.beat ? [tone.frequency, tone.frequency + tone.beat] : [tone.frequency]) {
      const oscillator = new OscillatorNode(graph.context, {
        type: tone.type ?? 'sine',
        frequency,
      })
      oscillator.connect(level)
      oscillator.start()
      graph.sources.add(oscillator)
    }
  }

  private loopBed(graph: Graph, bed: NoiseBed) {
    const {context} = graph
    const source = context.createBufferSource()
    source.buffer = whiteNoise(context)
    source.loop = true
    const filters = Array.from({length: bed.stages ?? 1}, () => new BiquadFilterNode(context, {
      type: bed.filter,
      frequency: bed.frequency,
      Q: bed.q ?? 0.7,
    }))
    const level = this.swayingLevel(graph, bed.volume, bed.sway)
    let tail: AudioNode = source
    for (const filter of filters) {
      tail = tail.connect(filter)
    }
    if (bed.drift) {
      const [rate, cents] = bed.drift
      const drift = context.createBufferSource()
      drift.buffer = swayCurve(context, rate)
      drift.loop = true
      const range = new GainNode(context, {gain: cents})
      drift.connect(range)
      for (const filter of filters) {
        range.connect(filter.detune)
      }
      drift.start(0, Math.random() * loopLength)
      graph.sources.add(drift)
    }
    tail.connect(level).connect(graph.bus)
    // Every bed starts somewhere else in the shared noise, so beds never move in lockstep.
    source.start(0, Math.random() * loopLength)
    graph.sources.add(source)
  }

  /** A gain at `volume`, swaying down by up to `depth` of it along a smooth random curve. */
  private swayingLevel(graph: Graph, volume: number, [rate, depth] = [0, 0] as readonly [number, number]) {
    const level = new GainNode(graph.context, {gain: volume * (1 - depth)})
    if (depth) {
      const sway = graph.context.createBufferSource()
      sway.buffer = swayCurve(graph.context, rate)
      sway.loop = true
      sway.connect(new GainNode(graph.context, {gain: volume * depth})).connect(level.gain)
      sway.start()
      graph.sources.add(sway)
    }
    return level
  }

  private tick(graph: Graph) {
    const now = graph.context.currentTime
    const until = now + lookahead
    if (until > graph.scheduledUntil) {
      this.schedule(Math.max(graph.scheduledUntil, now), until)
      graph.scheduledUntil = until
    }
  }
}
