import {lerp} from 'math'
import {easing} from 'math/time'

/** seconds that looping noise and sway curves last; white noise has no audible seam */
export const loopLength = 6

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>

/** A few seconds of white noise, shared by everything that sounds in a context. Looped or started somewhere at random, it never repeats audibly. */
export function whiteNoise(context: BaseAudioContext) {
  let buffer = noiseBuffers.get(context)
  if (!buffer) {
    buffer = context.createBuffer(1, context.sampleRate * loopLength, context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1
    }
    noiseBuffers.set(context, buffer)
  }
  return buffer
}

/** White noise that sounds the same for the same seed: every call returns its next sample, from −1 to 1. */
export function seededNoise(seed: string) {
  let state = 2_166_136_261
  for (const character of seed) {
    state = Math.imul(state ^ character.codePointAt(0)!, 16_777_619) >>> 0
  }
  return () => {
    state = Math.imul(state, 1_664_525) + 1_013_904_223 >>> 0
    return state / 2_147_483_648 - 1
  }
}

/** A smooth way round `targets`, easing from each to the next and from the last back to the first, by how many of them it has come past. */
export function wander(targets: ArrayLike<number>) {
  const {length} = targets
  return (position: number) => {
    const from = Math.floor(position)
    const index = (from % length + length) % length
    return lerp(targets[index], targets[(index + 1) % length], easing.sineInOut(position - from))
  }
}

/** samples per second of a sway curve, the lowest rate Chromium lets an `AudioBuffer` have: a few targets per second need no more, and its source interpolates them up to the context’s rate, so building one costs a sixteenth of a curve at 48 kHz */
export const swaySampleRate = 3000

/** Smooth random values in 0–1 that loop seamlessly, `rate` new targets per second, to modulate a level or a filter with. */
export function swayCurve(context: BaseAudioContext, rate: number) {
  const points = Math.max(2, Math.round(rate * loopLength))
  const walk = wander(Array.from({length: points}, Math.random))
  const sampleRate = Math.min(swaySampleRate, context.sampleRate)
  const buffer = context.createBuffer(1, sampleRate * loopLength, sampleRate)
  const data = buffer.getChannelData(0)
  const step = data.length / points
  for (let i = 0; i < data.length; i++) {
    data[i] = walk(i / step)
  }
  return buffer
}
