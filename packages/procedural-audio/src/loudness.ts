import {clamp} from 'math'

export type LoudnessOptions = {
  /** whether the samples go round, so what is measured at their beginning reaches back over their end */
  loop?: boolean
  /** seconds from one measurement to the next, 0.1 by default */
  step?: number
  /** how many seconds each measurement looks back, 0.4 by default, which meters call momentary */
  window?: number
}

type Samples = Float32Array | Float64Array

/**
 * How loud `channels` are to the ear, in LUFS, every `step` seconds: the K-weighted power of all of them together over the `window` before each moment, as ITU-R BS.1770 has it for up to three front channels. The value at an index is the one that many steps in, and the loudest of all is `Math.max(...loudness)`.
 * What lies before the samples and after them is silence, which is `-Infinity`. The last window reaches the end, so nothing is left out, however short. A loop has none of either: it is measured as it sounds once it has gone round.
 */
export default function measureLoudness(channels: ReadonlyArray<Samples>, sampleRate: number, {loop = false, step = 0.1, window = 0.4}: LoudnessOptions = {}) {
  const length = Math.max(...channels.map(channel => channel.length))
  const weighting = kWeighting(sampleRate)
  // the power of all channels up to each sample
  const sums = new Float64Array(length + 1)
  for (const channel of channels) {
    addPower(sums, channel, weighting, loop)
  }
  const whole = sums[length]
  const powerUntil = (sample: number) => {
    if (!loop) {
      return sums[clamp(sample, 0, length)]
    }
    const rounds = Math.floor(sample / length)
    return rounds * whole + sums[sample - rounds * length]
  }
  const samples = Math.max(1, Math.round(window * sampleRate))
  // Less than a sample, as dividing by a step may come out a hair above a whole number.
  const steps = Math.ceil(length / (step * sampleRate) - 1e-6)
  return Float64Array.from({length: loop ? steps : steps + 1}, (_, index) => {
    const until = Math.round(index * step * sampleRate)
    // Rounding must not leave a silent stretch of a loop with less than nothing.
    const power = Math.max(0, powerUntil(until) - powerUntil(until - samples))
    return 10 * Math.log10(power / samples) - 0.691
  })
}

/** The two filters of the K-weighting, a high shelf for what a head does to sound and a high pass, as [b0, b1, b2, a1, a2] of a biquad. The standard only lists them for 48 kHz. These are the analog ones behind them, which come out the same there. */
function kWeighting(sampleRate: number) {
  const shelf = Math.tan(Math.PI * 1681.974450955533 / sampleRate)
  const shelfQ = 0.7071752369554196
  const high = 10 ** (3.999843853973347 / 20)
  const middle = high ** 0.4996667741545416
  const shelfScale = 1 + shelf / shelfQ + shelf * shelf
  const pass = Math.tan(Math.PI * 38.13547087602444 / sampleRate)
  const passQ = 0.5003270373238773
  const passScale = 1 + pass / passQ + pass * pass
  return [
    [(high + middle * shelf / shelfQ + shelf * shelf) / shelfScale, 2 * (shelf * shelf - high) / shelfScale, (high - middle * shelf / shelfQ + shelf * shelf) / shelfScale, 2 * (shelf * shelf - 1) / shelfScale, (1 - shelf / shelfQ + shelf * shelf) / shelfScale],
    [1, -2, 1, 2 * (pass * pass - 1) / passScale, (1 - pass / passQ + pass * pass) / passScale],
  ] as const
}
/** Adds the power `channel` has built up by each sample to `sums`, which has one more, once it is weighted. */
function addPower(sums: Float64Array, channel: Samples, [[b0, b1, b2, a1, a2], [, , , c1, c2]]: ReturnType<typeof kWeighting>, loop: boolean) {
  const length = sums.length - 1
  let [x1, x2, y1, y2, z1, z2] = [0, 0, 0, 0, 0, 0]
  // A loop goes round once before it counts, by when the filters have settled.
  for (let round = loop ? 0 : 1; round < 2; round++) {
    let power = 0
    for (let index = 0; index < length; index++) {
      const input = channel[index] ?? 0
      const shelved = b0 * input + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
      const output = shelved - 2 * y1 + y2 - c1 * z1 - c2 * z2
      x2 = x1
      x1 = input
      y2 = y1
      y1 = shelved
      z2 = z1
      z1 = output
      power += output * output
      if (round) {
        sums[index + 1] += power
      }
    }
  }
}
