/** seconds until a change is heard: a context has already rendered what follows its current time, so nothing would begin smoothly any sooner */
export const lead = 0.025
/** the samples a context renders at once, over which a `playbackRate` holds still */
const quantum = 128

export type GlideOptions = {
  /** how far, 0–1, the change has come at a share of its time, by default just that share, which changes the pitch evenly */
  ease?: (share: number) => number
  /** seconds it takes, 0 by default, which changes it at once */
  seconds?: number
}
/** the rates from a sample of the context on, one for each quantum, the last of which holds on, and how far each quantum begins */
type Stretch = {
  readonly at: number
  readonly rates: Float32Array
  readonly travels: Float64Array
}

/** How fast something plays by the clock of a context, through any glides, and how far it has got. Whatever it drives keeps in step, even if it starts in the middle of a glide. */
export default class Tempo {
  private readonly context: BaseAudioContext
  private stretches: ReadonlyArray<Stretch>

  constructor(context: BaseAudioContext, rate: number) {
    this.context = context
    this.stretches = [{
      at: 0,
      rates: Float32Array.of(rate),
      travels: Float64Array.of(0),
    }]
  }

  /** the beginning of the first quantum a change can still hold on to */
  private get held() {
    return Math.ceil((this.now + lead * this.context.sampleRate) / quantum) * quantum
  }

  private get now() {
    return Math.round(this.context.currentTime * this.context.sampleRate)
  }

  /** the rate now, or the one it changes to within the {@link lead} */
  get rate() {
    return this.rateAt(Math.max(this.now, this.stretches.at(-1)!.at))
  }

  /** Changes to `rate`, from wherever a glide has got to. What it already drives has to {@link follow}. */
  change(rate: number, {ease = share => share, seconds = 0}: GlideOptions = {}) {
    const {context: {sampleRate}, held} = this
    const from = this.rateAt(held)
    const steps = seconds ? Math.max(1, Math.round(seconds * sampleRate / quantum)) : 0
    const rates = Float32Array.from({length: steps + 1}, (_, index) => (index === steps ? rate : from * (rate / from) ** ease(index / steps)))
    const at = held + quantum
    const travels = new Float64Array(steps + 1)
    travels[0] = this.travelAt(at / sampleRate)
    for (let index = 0; index < steps; index++) {
      travels[index + 1] = travels[index] + rates[index] * quantum
    }
    // Nothing asks for what has passed, and what was still to come gives way.
    const current = this.stretches.findLastIndex(stretch => stretch.at <= this.now)
    this.stretches = [...this.stretches.slice(current).filter(stretch => stretch.at <= held), {
      at,
      rates,
      travels,
    }]
  }

  /** Has a `playbackRate` of a source that starts at `time` go along with it, `ratio` times as fast. */
  drive(parameter: AudioParam, time: number, ratio: number) {
    const from = Math.round(time * this.context.sampleRate)
    parameter.value = this.rateAt(from) * ratio
    this.schedule(parameter, Math.floor(from / quantum) * quantum, ratio)
  }

  /** Has a parameter it {@link drive drives} go along with the last {@link change}. */
  follow(parameter: AudioParam, ratio: number) {
    const {at} = this.stretches.at(-1)!
    // It holds for a quantum before it changes, as a curve must not touch the one it takes over from.
    parameter.cancelAndHoldAtTime((at - quantum) / this.context.sampleRate)
    this.schedule(parameter, at, ratio)
  }

  /** How many samples of the output, had it always played at normal speed, it has come by `time`, which must not have passed. The rate only changes once per quantum, so its steps add up to more or less than the glide they follow. */
  travelAt(time: number) {
    const sample = Math.round(time * this.context.sampleRate)
    const {at, rates, travels} = this.stretchAt(sample)
    const index = Math.min(rates.length - 1, Math.floor((sample - at) / quantum))
    return travels[index] + (sample - at - index * quantum) * rates[index]
  }

  private rateAt(sample: number) {
    const {at, rates} = this.stretchAt(sample)
    return rates[Math.min(rates.length - 1, Math.floor((sample - at) / quantum))]
  }

  /** Lays out the rates from `first` on, the beginning of a quantum that already has its own, until they hold still. As a curve may set in a quantum late, for the same reason as below, it begins with what is there. */
  private schedule(parameter: AudioParam, first: number, ratio: number) {
    const {sampleRate} = this.context
    const {at, rates} = this.stretches.at(-1)!
    const last = at + (rates.length - 1) * quantum
    const steps = (last - first) / quantum
    if (steps > 0) {
      const curve = Float32Array.from({length: steps + 1}, (_, index) => this.rateAt(first + index * quantum) * ratio)
      parameter.setValueCurveAtTime(curve, first / sampleRate, steps * quantum / sampleRate)
    } else if (steps === 0) {
      // Half a sample early, as Chromium puts it off by a quantum if the time comes out a hair after the sample it means.
      parameter.setValueAtTime(this.rateAt(last) * ratio, (last - 0.5) / sampleRate)
    }
  }

  private stretchAt(sample: number) {
    return this.stretches.findLast(({at}) => at <= sample)!
  }
}
