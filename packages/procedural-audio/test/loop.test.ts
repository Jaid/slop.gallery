import type {Instrument, Tone} from '../src/instruments/main.ts'

import {expect, test} from 'bun:test'

import audioFixture from '../../../test/browserAudioFixture.ts'
import {bowls, choir, drone, glass, harp, levelLayers, piano, pitched, register, scales, stone, strings} from '../src/instruments/main.ts'
import {measureLoudness, ring, ringBuffer, seededNoise, SoundLoop} from '../src/main.ts'

const instruments = {
  stone,
  drone,
  strings,
  choir,
  bowls,
  piano,
  harp,
  glass,
}
type Part = keyof typeof instruments
const parts = Object.keys(instruments) as Array<Part>
const everything = Object.fromEntries(parts.map(part => [part, 1])) as Record<Part, number>
// Low enough to be quick, high enough for every partial.
const sampleRate = 16_000
const makeLoop = (seed = 1000, duration = 6) => new SoundLoop({
  seed,
  id: 'test',
  duration,
  instruments,
  sampleRate,
})
const power = (samples: Float32Array) => samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length
const loudest = (samples: Float32Array) => samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0)
const knock = (seed?: string) => ring(8000, [{
  click: [1, 0.01],
  modes: [],
}], [[0, 0, 1]], {seed})[0]
/** two layers added up */
const total = ([one, other]: ReturnType<Tone['render']>) => one.samples.map((sample, index) => sample + other.samples[index])
test('a mode with an attack swells in from silence, then rings like one without', () => {
  const [struck] = ring(8000, [{modes: [[500, 1, 1]]}], [[0, 0, 1]])
  const [rubbed] = ring(8000, [{modes: [[500, 1, 1, 0.05]]}], [[0, 0, 1]])
  expect(rubbed).toHaveLength(struck.length)
  expect(Math.abs(rubbed[0])).toBeLessThan(0.001)
  expect(loudest(rubbed.subarray(0, 40))).toBeLessThan(0.12)
  expect(loudest(struck.subarray(0, 40))).toBeGreaterThan(0.9)
  // After six time constants, only a quarter of a percent is missing.
  expect(loudest(rubbed.subarray(2400, 4000)) / loudest(struck.subarray(2400, 4000))).toBeCloseTo(1, 2)
})
test('a duration cuts what rings longer without a click and lasts beyond what rings shorter', () => {
  const [long] = ring(8000, [{modes: [[500, 1, 1e6]]}], [[0, 0, 1]], {duration: 0.6})
  expect(long).toHaveLength(4800)
  expect(loudest(long.subarray(3000, 4000))).toBeCloseTo(1, 2)
  expect(loudest(long.subarray(-16))).toBeLessThan(0.001)
  const [short] = ring(8000, [{modes: [[500, 1, 0.1]]}], [[0, 0, 1]], {duration: 0.6})
  expect(short).toHaveLength(4800)
  // It ends 100 dB down, instead of 60.
  expect(loudest(short.subarray(850, 1200))).toBeGreaterThan(0)
  expect(loudest(short.subarray(1400))).toBe(0)
})
test('seeded knocks repeat, unseeded ones do not', () => {
  expect(knock('a')).toEqual(knock('a'))
  expect(knock('a')).not.toEqual(knock('b'))
  expect(knock()).not.toEqual(knock())
  expect(loudest(knock('a'))).toBeGreaterThan(0.1)
  const [one, same] = [seededNoise('x'), seededNoise('x')]
  for (let index = 0; index < 100; index++) {
    const sample = one()
    expect(sample).toBe(same())
    expect(Math.abs(sample)).toBeLessThanOrEqual(1)
  }
})
test('all notes of a scale are at least a whole tone apart, in every register', () => {
  for (const scale of scales) {
    const notes = [...new Set(scale.flat())].toSorted((a, b) => a - b)
    for (const [index, note] of notes.entries()) {
      expect((notes[index + 1] ?? 2 * notes[0]) / note).toBeGreaterThan(1.11)
    }
  }
  for (const frequency of [50, 123, 155.9, 400]) {
    const moved = register(frequency, 196)
    expect(moved).toBeGreaterThanOrEqual(196)
    expect(moved).toBeLessThan(392)
    expect(Math.log2(moved / frequency) % 1).toBeCloseTo(0, 9)
  }
})
test('any stretch mixed on its own is the same as in one go, across the seam and any number of rounds', () => {
  // The shortest loop, where every note outlasts it several times, and one of an odd length.
  for (const loop of [makeLoop(7, 1), makeLoop(0, 3.21)]) {
    const {length} = loop
    const [left, right] = loop.mix(everything)
    expect(left).toHaveLength(length)
    expect(left).not.toEqual(right)
    for (const start of [-1547, 17 * length - 1547]) {
      const [across] = loop.mix(everything, {
        count: 4000,
        start,
      })
      expect(across.subarray(0, 1547)).toEqual(left.subarray(-1547))
      expect(across.subarray(1547)).toEqual(left.subarray(0, 4000 - 1547))
    }
    // The step over the seam is one like any other.
    const steps = left.map((sample, index) => Math.abs(sample - left.at(index - 1)!))
    expect(steps[0]).toBeLessThanOrEqual(loudest(steps.subarray(1)))
    // Every other sample is just that.
    const [rough] = loop.mix(everything, {
      count: 100,
      stride: 2,
    })
    expect(rough[30]).toBe(left[60])
  }
})
test('seed, ID and duration make the take, and the seed rolled for one can be used again', () => {
  const [take] = makeLoop().mix(everything)
  expect(makeLoop().mix(everything)[0]).toEqual(take)
  expect(makeLoop(1001).mix(everything)[0]).not.toEqual(take)
  const random = new SoundLoop({
    duration: 2,
    instruments,
    sampleRate,
  })
  const other = random.reroll()
  expect(other.seed).not.toBe(random.seed)
  expect(other.duration).toBe(2)
  expect(other.reroll(random.seed).mix({stone: 1})[0]).toEqual(random.mix({stone: 1})[0])
  expect(() => makeLoop(1, 0.5)).toThrow(RangeError)
  // A few more samples stretch the same notes instead of rolling others.
  const stretched = new SoundLoop({
    seed: 1000,
    id: 'test',
    duration: 6,
    length: 6 * sampleRate + 200,
    instruments,
    sampleRate,
  })
  expect(stretched.mix({piano: 1})[0]).toHaveLength(96_200)
  expect(power(stretched.mix({piano: 1})[0]) / power(makeLoop().mix({piano: 1})[0])).toBeCloseTo(1, 1)
})
test('every instrument sounds, softly, wide but for the drone, and none changes another', () => {
  const alone = makeLoop()
  const together = makeLoop()
  const all = together.mix(everything)
  expect(Math.max(...all.map(loudest))).toBeLessThan(1)
  const sum = [new Float32Array(alone.length), new Float32Array(alone.length)]
  for (const part of parts) {
    const [left, right] = alone.mix({[part]: 1})
    expect(Math.sqrt(power(left))).toBeGreaterThan(0.005)
    let shared = 0
    for (let index = 0; index < left.length; index++) {
      shared += left[index] * right[index] / left.length
      sum[0][index] += left[index]
      sum[1][index] += right[index]
    }
    const correlation = shared / Math.sqrt(power(left) * power(right))
    if (part === 'drone') {
      expect(correlation).toBeGreaterThan(0.9)
    } else {
      expect(correlation).toBeLessThan(0.93)
    }
    // Both ears in phase: folding them together loses far less than the 3 dB of unrelated ones.
    const mono = (power(left) + power(right) + 2 * shared) / 4
    expect(10 * Math.log10((power(left) + power(right)) / 2 / mono)).toBeLessThan(2)
    // No fade to silence anywhere, also not around the seam. Only phrases have rests between them.
    const rests = part === 'piano' || part === 'harp'
    expect(Math.min(...alone.peaks({[part]: 1}, 6))).toBeGreaterThanOrEqual(rests ? 0 : 0.004)
  }
  expect(loudest(sum[0].map((sample, index) => sample - all[0][index]))).toBeLessThan(1e-5)
  // Levels scale, and a part at 0 is not even laid out.
  const [half] = alone.mix({glass: 0.5})
  expect(half[5000]).toBeCloseTo(alone.mix({glass: 1})[0][5000] / 2, 7)
  expect(alone.mix({glass: 0})[0].every(sample => sample === 0)).toBe(true)
})
test('tones are rendered only once heard, or all ahead, giving way in between', async () => {
  let rendered = 0
  const ticking: Instrument = stage => {
    const tone = pitched(frequency => stage.tone(0.1, () => {
      rendered++
      const until = performance.now() + 3
      while (performance.now() < until) {
        // busy like an instrument
      }
      return levelLayers([{samples: Float32Array.from({length: 1600}, (_, index) => Math.sin(index * frequency))}], {peak: 0.5})
    }))
    for (let index = 0; index < 8; index++) {
      stage.place(tone(index + 1), index)
    }
    // the first one again
    stage.place(tone(1), 7.5, {pan: 1})
  }
  const loop = new SoundLoop({
    seed: 1,
    duration: 8,
    instruments: {ticking},
    sampleRate,
  })
  expect(rendered).toBe(0)
  const second = {count: sampleRate}
  expect(loudest(loop.mix({ticking: 1}, second)[0])).toBeCloseTo(0.5 * Math.SQRT1_2, 5)
  expect(rendered).toBe(1)
  loop.mix({ticking: 1}, second)
  expect(rendered).toBe(1)
  expect(loop.isPrepared({ticking: 1})).toBe(false)
  expect(loop.isPrepared({ticking: 0})).toBe(true)
  let turns = 0
  const timer = setInterval(() => turns++)
  await loop.prepare({ticking: 1})
  clearInterval(timer)
  expect(rendered).toBe(8)
  expect(turns).toBeGreaterThan(1)
  expect(loop.isPrepared({ticking: 1})).toBe(true)
  // Hard right, so nothing of it reaches the left ear.
  const [left, right] = loop.mix({ticking: 1}, {
    start: 7.5 * sampleRate,
    count: 1600,
  })
  expect(loudest(left)).toBeLessThan(1e-9)
  expect(loudest(right)).toBeCloseTo(0.5, 5)
  const given = new AbortController
  given.abort()
  await expect(loop.reroll().prepare({ticking: 1}, given)).rejects.toThrow()
})
test('a tone brought to a level is as loud as asked, all layers together', () => {
  const layers = () => [1, -0.4].map(level => ({samples: Float32Array.from({length: 9000}, (_, index) => level * Math.sin(index / 9))}))
  expect(loudest(total(levelLayers(layers(), {peak: 0.2})))).toBeCloseTo(0.2, 6)
  const swelling = total(levelLayers(layers(), {
    crest: 0.3,
    rms: 0.05,
  }))
  expect(Math.sqrt(power(swelling))).toBeCloseTo(0.05, 6)
  expect(swelling[0]).toBe(0)
  expect(Math.abs(swelling.at(-1)!)).toBe(0)
  const most = loudest(swelling)
  expect(Math.abs(swelling.findIndex(sample => Math.abs(sample) === most) / 9000 - 0.3)).toBeLessThan(0.02)
})
/** the same tone every two seconds, from anywhere between the ears */
const beeping: Instrument = stage => {
  const tone = stage.strike([{modes: [[440, 1, 0.8]]}], 1, {lufs: -26})
  for (const [index, pan] of [-1, -0.4, 0, 0.9].entries()) {
    stage.place(tone, index * 2, {pan})
  }
}
test('a tone brought to a loudness is as loud to the ear as asked, whatever its pitch, wherever it is panned', () => {
  const rate = 16_000
  const [low, high] = [80, 3000].map(frequency => levelLayers([1, -0.4].map(level => ({samples: Float32Array.from({length: rate}, (_, index) => level * Math.sin(2 * Math.PI * frequency * index / rate))})), {lufs: -30}, rate))
  for (const layers of [low, high]) {
    expect(Math.max(...measureLoudness([total(layers)], rate))).toBeCloseTo(-30, 1)
  }
  // The ear is less keen on the low one, so that has to be stronger.
  expect(power(total(low)) / power(total(high))).toBeGreaterThan(2)
  const loop = new SoundLoop({
    seed: 1,
    duration: 8,
    instruments: {beeping},
    sampleRate: rate,
  })
  const loudness = measureLoudness(loop.mix({beeping: 1}), rate)
  for (let index = 0; index < 4; index++) {
    expect(Math.max(...loudness.slice(index * 20, index * 20 + 15))).toBeCloseTo(-26, 1)
  }
  // Silence stays silent.
  expect(levelLayers([{samples: new Float32Array(100)}], {lufs: -20}, rate)[0].samples.every(sample => sample === 0)).toBe(true)
})
test('a tone that never stops goes round without a step, for any duration, once it is tuned and as long as the loop', () => {
  // For 1.1 s, rounding up its seconds makes one sample too many.
  for (const [duration, length] of [[1.1, undefined], [2, 32_100], [3.21, undefined]] as const) {
    let hertz = 0
    const humming: Instrument = stage => {
      hertz = stage.tune(220)
      expect(Math.abs(hertz - 220)).toBeLessThanOrEqual(0.5 * sampleRate / stage.length + 1e-9)
      const samples = Float32Array.from({length: stage.length}, (_, index) => Math.sin(2 * Math.PI * hertz * index / sampleRate))
      stage.place(stage.tone(stage.length / stage.sampleRate, () => [{samples}]), 0.3)
    }
    const loop = new SoundLoop({
      seed: 1,
      duration,
      instruments: {humming},
      length,
      sampleRate,
    })
    const [left] = loop.mix({humming: 1})
    expect(hertz * loop.length / sampleRate).toBeCloseTo(Math.round(hertz * loop.length / sampleRate), 9)
    // All of it is there, with nothing doubled anywhere.
    expect(Math.sqrt(2 * power(left))).toBeCloseTo(Math.SQRT1_2, 3)
    const steps = left.map((sample, index) => Math.abs(sample - left.at(index - 1)!))
    expect(loudest(steps)).toBeLessThan(2 * Math.PI * hertz / sampleRate * Math.SQRT1_2 * 1.001)
    const [across] = loop.mix({humming: 1}, {
      count: 1000,
      start: -500,
    })
    expect(across.subarray(0, 500)).toEqual(left.subarray(-500))
  }
})
test('ringBuffer and toBuffer hand the samples to a context', () => {
  const fixture = audioFixture()
  const bodies = [{
    modes: [[500, 1, 0.2]],
    pan: 1,
  }] as const
  const buffer = ringBuffer(fixture.context, bodies, [[0, 0, 1]])
  expect(buffer.getChannelData(1)).toEqual(ring(8000, bodies, [[0, 0, 1]])[1])
  const loop = makeLoop()
  const whole = loop.toBuffer(fixture.context, {glass: 1})
  expect(whole.sampleRate).toBe(sampleRate)
  expect(whole.getChannelData(1)).toEqual(loop.mix({glass: 1})[1])
  fixture.restore()
})
