import {expect, test} from 'bun:test'

import {measureLoudness, seededNoise} from '../src/main.ts'

const sine = (frequency: number, level: number, seconds: number, sampleRate: number) => Float32Array.from({length: seconds * sampleRate}, (_, index) => level * Math.sin(2 * Math.PI * frequency * index / sampleRate))
const noise = (length: number, seed = 'noise') => {
  const next = seededNoise(seed)
  return Float32Array.from({length}, next)
}
test('a tone of 1 kHz in both ears is as many LUFS as dBFS, at any sample rate, and half of that in one of them', () => {
  for (const sampleRate of [16_000, 44_100, 48_000, 96_000]) {
    const channel = sine(1000, 10 ** (-23 / 20), 2, sampleRate)
    expect(measureLoudness([channel, channel], sampleRate).at(-1)).toBeCloseTo(-23, 1)
    expect(measureLoudness([channel], sampleRate).at(-1)).toBeCloseTo(-26, 1)
    // The ear hears far less of the lowest.
    const low = sine(25, 10 ** (-23 / 20), 2, sampleRate)
    expect(measureLoudness([low, low], sampleRate).at(-1)).toBeLessThan(-29)
  }
})
test('at 48 kHz, it weighs sound like the filters the standard lists', () => {
  const samples = noise(48_000)
  let signal = Float64Array.from(samples)
  for (const [b0, b1, b2, a1, a2] of [[1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585], [1, -2, 1, -1.99004745483398, 0.99007225036621]]) {
    const filtered = new Float64Array(signal.length)
    for (let index = 0; index < signal.length; index++) {
      filtered[index] = b0 * signal[index] + b1 * (signal[index - 1] ?? 0) + b2 * (signal[index - 2] ?? 0) - a1 * (filtered[index - 1] ?? 0) - a2 * (filtered[index - 2] ?? 0)
    }
    signal = filtered
  }
  const loudness = measureLoudness([samples], 48_000, {
    step: 0.25,
    window: 0.05,
  })
  expect(loudness).toHaveLength(5)
  for (const index of [1, 2, 3, 4]) {
    const window = signal.subarray(index * 12_000 - 2400, index * 12_000)
    expect(loudness[index]).toBeCloseTo(-0.691 + 10 * Math.log10(window.reduce((sum, value) => sum + value * value, 0) / 2400), 9)
  }
})
test('what lies before and after a short sound counts as silence', () => {
  const long = sine(1000, 0.5, 1, 48_000)
  const short = sine(1000, 0.5, 0.1, 48_000)
  const loudness = measureLoudness([short], 48_000)
  expect(loudness).toHaveLength(2)
  expect(loudness[0]).toBe(-Infinity)
  // A quarter of the window is 6 dB less than all of it.
  expect(loudness[1]).toBeCloseTo(measureLoudness([long], 48_000).at(-1)! - 10 * Math.log10(4), 1)
  // The last measurement reaches the end, wherever the steps fall.
  expect(measureLoudness([short], 48_000, {step: 0.07})).toHaveLength(3)
  expect(measureLoudness([short], 48_000, {step: 0.07})[2]).toBeCloseTo(loudness[1], 9)
  expect(Math.max(...measureLoudness([new Float32Array(4800)], 48_000))).toBe(-Infinity)
})
test('a loop is measured as it sounds once it has gone round', () => {
  const sampleRate = 8000
  const samples = noise(5000)
  for (let index = 0; index < 2500; index++) {
    samples[index] *= 0.1
  }
  const twice = new Float32Array(10_000)
  twice.set(samples)
  twice.set(samples, 5000)
  const round = measureLoudness([samples], sampleRate, {
    loop: true,
    step: 0.025,
  })
  const doubled = measureLoudness([twice], sampleRate, {step: 0.025})
  expect(round).toHaveLength(25)
  for (const [index, value] of round.entries()) {
    expect(value).toBeCloseTo(doubled[index + 25], 6)
  }
  // Also one shorter than the window, which goes round within it.
  const brief = measureLoudness([sine(1000, 0.5, 0.1, sampleRate)], sampleRate, {loop: true})
  expect(brief).toHaveLength(1)
  expect(brief[0]).toBeCloseTo(measureLoudness([sine(1000, 0.5, 2, sampleRate)], sampleRate).at(-1)!, 2)
})
