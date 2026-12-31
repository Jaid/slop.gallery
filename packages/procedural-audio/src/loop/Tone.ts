import measureLoudness from '../loudness.ts'

/** a part of a {@link Tone} with a place of its own, like a player of a section or one of two tones beating against each other */
export type ToneLayer = {
  samples: Float32Array
  /** how far from its note it sits, outward if positive, inward and across if negative, 1 being half the way between the ears; 0 by default */
  side?: number
}
/**
 * how loud a tone is, by one of three:
 * - `peak`: its loudest sample
 * - `rms`: the root mean square it has once windowed, rising to its `crest`, a share of its length, and falling from there, silent at both ends
 * - `lufs`: its loudest 400 ms as the ear hears them, whatever its pitch, see `measureLoudness`. As notes are panned at equal power, that is how loud a note of it is in stereo, unless its layers sit apart.
 */
export type ToneLevel = {
  crest: number
  rms: number
} | {lufs: number} | {peak: number}

/** Brings `layers` to `level` together, in place, so it holds for their sum, wherever each of them sits. Only `lufs` depends on their `sampleRate`. */
export function levelLayers(layers: ReadonlyArray<ToneLayer>, level: Exclude<ToneLevel, {lufs: number}>): ReadonlyArray<ToneLayer>
export function levelLayers(layers: ReadonlyArray<ToneLayer>, level: ToneLevel, sampleRate: number): ReadonlyArray<ToneLayer>
export function levelLayers(layers: ReadonlyArray<ToneLayer>, level: ToneLevel, sampleRate = 0) {
  const length = Math.max(...layers.map(({samples}) => samples.length))
  const sum = new Float64Array(length)
  for (const {samples} of layers) {
    if ('rms' in level) {
      swell(samples, length, level.crest)
    }
    // Counted by hand, as iterating over the entries of this many samples takes several times as long.
    const count = samples.length
    for (let index = 0; index < count; index++) {
      sum[index] += samples[index]
    }
  }
  let energy = 0
  let loudest = 0
  for (let index = 0; index < length; index++) {
    energy += sum[index] * sum[index]
    loudest = Math.max(loudest, Math.abs(sum[index]))
  }
  if (loudest) {
    let scale: number
    if ('lufs' in level) {
      // Measured every 10 ms, which finds the loudest within a tenth of a decibel.
      scale = 10 ** ((level.lufs - Math.max(...measureLoudness([sum], sampleRate, {step: 0.01}))) / 20)
    } else {
      // Beating tones may stand out from their average, though never by more than 14 dB.
      scale = 'rms' in level ? Math.min(level.rms / Math.sqrt(energy / length), 5 * level.rms / loudest) : level.peak / loudest
    }
    for (const {samples} of layers) {
      for (let index = 0; index < samples.length; index++) {
        samples[index] *= scale
      }
    }
  }
  return layers
}

/** `samples` at twice their rate, interpolated linearly. */
export function doubleRate(samples: Float32Array) {
  const doubled = new Float32Array(2 * samples.length)
  for (let index = 0; index < samples.length; index++) {
    doubled[2 * index] = samples[index]
    doubled[2 * index + 1] = (samples[index] + (samples[index + 1] ?? 0)) / 2
  }
  return doubled
}

/** Makes a tone per frequency, once for all the notes at that pitch. */
export function pitched(make: (frequency: number) => Tone) {
  const tones = new Map<number, Tone>
  return (frequency: number) => {
    const key = Math.round(frequency * 100)
    let tone = tones.get(key)
    if (!tone) {
      tone = make(frequency)
      tones.set(key, tone)
    }
    return tone
  }
}

/** Lets `samples` rise smoothly to the `crest` of `length` and fall from there, in place. */
function swell(samples: Float32Array, length: number, crest: number) {
  for (let index = 0; index < samples.length; index++) {
    const at = index / (length - 1)
    const height = at < crest ? at / crest : (1 - at) / (1 - crest)
    samples[index] *= height * height * (3 - 2 * height)
  }
}

/** One sound an instrument plays any number of notes with, rendered when it is first heard or prepared. */
export default class Tone {
  /** samples until it has fallen silent */
  readonly length: number
  private readonly make: () => ReadonlyArray<ToneLayer>
  private rendered?: ReadonlyArray<ToneLayer>

  constructor(length: number, make: () => ReadonlyArray<ToneLayer>) {
    this.length = length
    this.make = make
  }

  get ready() {
    return Boolean(this.rendered)
  }

  render() {
    return this.rendered ??= this.make()
  }
}
