import type {Effect} from '../src/main.ts'

import {afterEach, expect, spyOn, test} from 'bun:test'

import audioFixture from '../../../test/browserAudioFixture.ts'
import {Canvas, highPass, lowPass, saw, seededNoise, StateVariableFilter, swayCurve} from '../src/main.ts'

const sampleRate = 8000
const loudest = (samples: Float32Array) => samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0)
const mean = (samples: Float32Array) => samples.reduce((sum, sample) => sum + sample, 0) / samples.length
const power = (samples: Float32Array) => samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length
/** how far it steps from each sample to the next, from the last to the first at index 0 */
const steps = (samples: Float32Array) => samples.map((sample, index) => Math.abs(sample - samples.at(index - 1)!))
/** how much of `frequency` there is in `samples`, as the level of a sine */
const levelOf = (samples: Float32Array, frequency: number, rate = sampleRate) => {
  let [real, imaginary] = [0, 0]
  for (const [index, sample] of samples.entries()) {
    real += sample * Math.cos(2 * Math.PI * frequency * index / rate)
    imaginary += sample * Math.sin(2 * Math.PI * frequency * index / rate)
  }
  return 2 * Math.hypot(real, imaginary) / samples.length
}
const note = {
  at: 0.1,
  attack: 0.01,
  frequency: 440,
  gain: 0.5,
  length: 0.4,
}
/** a note of noise by the rolls it is given */
const hiss = (options: Partial<ConstructorParameters<typeof Canvas>[0]>) => {
  const canvas = new Canvas({
    length: 4000,
    sampleRate,
    ...options,
  })
  canvas.air(note, 1.2)
  return canvas.left
}
const fillRight = (canvas: Canvas) => {
  canvas.right.fill(1)
}
const withoutOffset = () => highPass(sampleRate, 20)
afterEach(() => {
  spyOn(Math, 'random').mockRestore()
})
test('a voice sounds from its onset to its end, counted from the origin, and pans at equal power', () => {
  const canvas = new Canvas({
    length: 8000,
    origin: 0.25,
    sampleRate,
  })
  canvas.tone({
    ...note,
    pan: 1,
  })
  expect(loudest(canvas.left)).toBe(0)
  expect(canvas.right.findIndex(Boolean)).toBeWithin(2800, 2804)
  expect(canvas.right.findLastIndex(Boolean)).toBeWithin(5900, 6001)
  expect(loudest(canvas.right)).toBeWithin(0.4, 0.5)
  // One that began before the start is cut off there, one past the end leaves nothing.
  canvas.tone({
    ...note,
    at: -0.3,
    pan: -1,
  })
  expect(canvas.left[1]).not.toBe(0)
  const later = Float32Array.from(canvas.right)
  canvas.tone({
    ...note,
    at: 5,
  })
  expect(canvas.right).toEqual(later)
  for (const pan of [-0.7, 0, 0.3]) {
    const both = new Canvas({
      length: 8000,
      sampleRate,
    })
    both.tone({
      ...note,
      pan,
    })
    const mono = new Canvas({
      length: 8000,
      mono: true,
      sampleRate,
    })
    mono.tone({
      ...note,
      pan,
    })
    expect(power(both.left) + power(both.right)).toBeCloseTo(power(mono.left), 8)
    expect(power(both.right) / power(both.left)).toBeCloseTo((1 + pan) / (1 - pan), 3)
    // One channel, once.
    expect(mono.right).toBe(mono.left)
    expect(mono.channels).toHaveLength(1)
  }
})
test('what rings on goes past its length at the pace it has', () => {
  const [cut, ringing] = [false, true].map(rings => {
    const canvas = new Canvas({
      length: 8000,
      mono: true,
      sampleRate,
    })
    canvas.tone({
      ...note,
      rings,
    })
    return canvas.left
  })
  expect(loudest(cut.subarray(4000))).toBe(0)
  expect(ringing.subarray(0, 900)).toEqual(cut.subarray(0, 900))
  // Another fifth of its length is another e-fold.
  expect(loudest(ringing.subarray(4000, 4100)) / loudest(ringing.subarray(4624, 4724))).toBeCloseTo(Math.E, 1)
})
test('the same rolls make the same noise, by a seed or a function, in the order the voices play', () => {
  expect(hiss({seed: 'a'})).toEqual(hiss({seed: 'a'}))
  expect(hiss({seed: 'a'})).not.toEqual(hiss({seed: 'b'}))
  expect(hiss({})).not.toEqual(hiss({}))
  let rolls = 0
  expect(loudest(hiss({random() {
    rolls++
    return 0.5
  }}))).toBe(0)
  // one for each sample of the voice
  expect(rolls).toBe(3200)
})
test('an oscillator follows the glide with its phase and is told where the voice is', () => {
  const canvas = new Canvas({
    length: 8000,
    mono: true,
    sampleRate,
  })
  const told: Array<[phase: number, t: number, time: number, frequency: number]> = []
  canvas.wave({
    ...note,
    frequency: 200,
    end: 800,
  }, (...now) => {
    told.push(now)
    return 0
  })
  expect(told).toHaveLength(3200)
  expect(told[0].slice(1)).toEqual([0, 0, 200])
  expect(told[1600][3]).toBeCloseTo(400, 6)
  expect(told[1600].slice(1, 3)).toEqual([0.5, 0.2])
  for (let index = 1; index < told.length; index++) {
    expect(told[index][0] - told[index - 1][0]).toBeCloseTo(2 * Math.PI * told[index][3] / sampleRate, 9)
  }
})
test('a loop takes what rings on past its end round to its beginning, however often', () => {
  const voice = {
    ...note,
    at: 0.35,
    frequency: 317,
    length: 1.7,
    pan: [-0.8, 0.6],
  } as const
  const long = new Canvas({
    length: 40_000,
    sampleRate,
  })
  const loop = new Canvas({
    length: 4001,
    loop: true,
    sampleRate,
  })
  long.tone(voice)
  loop.tone(voice)
  const folded = new Float64Array(4001)
  for (const [index, sample] of long.left.entries()) {
    folded[index % 4001] += sample
  }
  expect(loudest(loop.left.map((sample, index) => sample - folded[index]))).toBeLessThan(1e-6)
  // A time before the start is one toward the end.
  const [early, late] = [-0.1, -0.1 + 4001 / sampleRate].map(at => {
    const canvas = new Canvas({
      length: 4001,
      loop: true,
      sampleRate,
    })
    canvas.tone({
      ...voice,
      at,
    })
    return canvas.right
  })
  expect(early).toEqual(late)
  expect(() => loop.tone({
    ...voice,
    release: 0,
    rings: true,
  })).toThrow(RangeError)
})
test('what never stops has no seam in a loop, once it is tuned to it', () => {
  // Shorter than a second, so its filters go round several times to settle.
  for (const length of [3000, 12_345]) {
    const canvas = new Canvas({
      length,
      loop: true,
      sampleRate,
      seed: 'endless',
    })
    const hertz = canvas.tune(440)
    expect(hertz * length / sampleRate).toBeCloseTo(Math.round(hertz * length / sampleRate), 9)
    expect(Math.abs(hertz - 440)).toBeLessThanOrEqual(sampleRate / length / 2 + 1e-9)
    // Never so low that it stands still.
    expect(canvas.tune(0.001)).toBeCloseTo(sampleRate / length, 9)
    const breath = canvas.wander(4)
    canvas.hold(time => [(0.3 + 0.7 * breath(time)) * Math.sin(2 * Math.PI * hertz * time), 0])
    const [first, ...others] = steps(canvas.left)
    expect(first).toBeLessThanOrEqual(others.reduce((most, step) => Math.max(most, step), 0))
    const wind = canvas.blank()
    wind.bed(8, time => [300 + 200 * breath(time), 1, 0.5])
    // A narrow band of noise is smooth, so a seam would stand out.
    const bends = wind.left.map((sample, index) => Math.abs(wind.left[(index + 1) % length] - 2 * sample + wind.left.at(index - 1)!))
    expect(Math.max(bends[0], bends.at(-1)!)).toBeLessThanOrEqual(loudest(bends.subarray(1, -1)))
    expect(power(wind.right) / power(wind.left)).toBeCloseTo(3, 3)
    const mono = new Canvas({
      length,
      loop: true,
      mono: true,
      sampleRate,
    })
    mono.hold(() => [0.5, 1])
    expect(mono.left.every(sample => sample === 0.5)).toBe(true)
  }
})
test('effects over a loop have settled by its seam, on a bus as well as over all of it', () => {
  const play = (canvas: Canvas) => canvas.hold(time => [Math.sin(2 * Math.PI * canvas.tune(500) * time) + 0.4, 0])
  const [open, loop] = [false, true].map(goesRound => {
    const canvas = new Canvas({
      length: 2000,
      loop: goesRound,
      sampleRate,
    })
    play(canvas)
    canvas.through(withoutOffset)
    return canvas
  })
  // The offset is gone from the start, not only by the end.
  expect(Math.abs(mean(loop.left.subarray(0, 160)))).toBeLessThan(0.002)
  expect(mean(open.left.subarray(0, 160))).toBeGreaterThan(0.05)
  const bus = loop.blank()
  bus.bus(play, withoutOffset)
  expect(bus.left).toEqual(loop.left)
  // It adds to what is there, each channel through a chain of its own, which is told the time.
  const times: Array<number> = []
  let chains = 0
  const both = new Canvas({
    length: 4,
    origin: 0.5,
    sampleRate,
  })
  both.left.fill(1)
  const double: Effect = (sample, time) => {
    times.push(time)
    return 2 * sample
  }
  both.bus(fillRight, () => {
    chains++
    return double
  })
  expect(chains).toBe(2)
  expect([...both.left, ...both.right]).toEqual([1, 1, 1, 1, 2, 2, 2, 2])
  expect(times.slice(0, 2)).toEqual([-0.5, 1 / sampleRate - 0.5])
})
test('a filter parts low, band and high, moves without blowing up and passes its middle as loud as it came in', () => {
  const through = (frequency: number, end: 'band' | 'high' | 'low', q?: number) => {
    const filter = new StateVariableFilter(sampleRate, q)
    return levelOf(Float32Array.from({length: 8000}, (_, index) => filter.feed(Math.sin(2 * Math.PI * frequency * index / sampleRate), 1000)[end]).subarray(4000), frequency)
  }
  expect(through(100, 'low')).toBeCloseTo(1, 2)
  expect(through(1000, 'low')).toBeCloseTo(Math.SQRT1_2, 2)
  expect(through(3500, 'low')).toBeLessThan(0.02)
  expect(through(3500, 'high')).toBeCloseTo(1, 1)
  expect(through(100, 'high')).toBeLessThan(0.02)
  for (const q of [0.7, 9]) {
    expect(through(1000, 'band', q)).toBeCloseTo(1, 2)
  }
  expect(through(100, 'band', 9)).toBeLessThan(0.02)
  // Tuned past half the sample rate, it stays as high as it can go.
  const canvas = new Canvas({
    length: 48_000,
    seed: 'high',
  })
  canvas.air({
    at: 0,
    attack: 0.1,
    end: 28_000,
    frequency: 20_000,
    gain: 1,
    length: 1,
  }, 1)
  expect(loudest(canvas.left)).toBeWithin(0.1, 2)
})
test('one pole takes half the power at its frequency, from either end', () => {
  for (const [make, high, low] of [[lowPass, 0.35, 1], [highPass, 0.95, 0.1]] as const) {
    const through = (frequency: number) => {
      const effect = make(48_000, 500)
      return levelOf(Float32Array.from({length: 48_000}, (_, index) => effect(Math.sin(2 * Math.PI * frequency * index / 48_000))).subarray(24_000), frequency, 48_000)
    }
    expect(through(500)).toBeCloseTo(Math.SQRT1_2, 1)
    expect(through(1500)).toBeCloseTo(high, 1)
    expect(through(50)).toBeCloseTo(low, 1)
  }
})
test('a saw leaves out the partials the sample rate has no room for and lets go of them without a click', () => {
  const rate = 48_000
  const play = (frequency: number, limited: boolean) => Float32Array.from({length: rate}, (_, index) => saw(2 * Math.PI * frequency * index / rate, 30, 40, limited ? frequency / rate : undefined))
  // The 12th partial of 4100 Hz would come back at 1200 Hz.
  expect(levelOf(play(4100, false), 1200, rate)).toBeGreaterThan(0.05)
  expect(levelOf(play(4100, true), 1200, rate)).toBeLessThan(1e-6)
  expect(levelOf(play(4100, true), 4100, rate)).toBeCloseTo(levelOf(play(4100, false), 4100, rate), 6)
  // Low enough, all of them fit.
  expect(play(200, true)).toEqual(play(200, false))
  for (const phase of [0.4, 2, 5]) {
    let before = saw(phase, 30, 40, 0.01)
    for (let pitch = 0.01; pitch < 0.4; pitch *= 1.0001) {
      const now = saw(phase, 30, 40, pitch)
      expect(Math.abs(now - before)).toBeLessThan(0.004)
      before = now
    }
  }
})
test('sway curves and wandering are the same walk, eased from one target to the next and back to the first', () => {
  const targets = [0.2, 0.9, 0.4, 0.6, 0.1, 0.8]
  let roll = 0
  spyOn(Math, 'random').mockImplementation(() => targets[roll++ % targets.length])
  const fixture = audioFixture()
  const curve = swayCurve(fixture.context, 1).getChannelData(0)
  fixture.restore()
  roll = 0
  const canvas = new Canvas({
    length: 6 * sampleRate,
    loop: true,
    random: () => targets[roll++ % targets.length],
    sampleRate,
  })
  const wandering = canvas.wander(1)
  for (let second = 0; second < 6; second++) {
    expect(wandering(second)).toBeCloseTo(targets[second], 9)
    expect(wandering(second + 0.5)).toBeCloseTo((targets[second] + targets[(second + 1) % 6]) / 2, 9)
    for (const time of [second, second + 0.13, second + 0.77]) {
      expect(curve[Math.round(time * 3000)]).toBeCloseTo(wandering(time), 3)
    }
  }
  expect(wandering(-1)).toBeCloseTo(targets[5], 9)
  expect(wandering(6)).toBeCloseTo(targets[0], 9)
  roll = 0
  expect(canvas.wander(1, 2)(1)).toBeCloseTo(0.81, 9)
})
test('a canvas becomes a buffer of as many channels as it has', () => {
  const fixture = audioFixture()
  for (const mono of [false, true]) {
    const canvas = new Canvas({
      length: 100,
      mono,
      sampleRate: 16_000,
      seed: 'x',
    })
    canvas.hold(() => [canvas.random(), -0.4])
    const buffer = canvas.toBuffer(fixture.context)
    expect(buffer).toMatchObject({
      length: 100,
      numberOfChannels: mono ? 1 : 2,
      sampleRate: 16_000,
    })
    expect(buffer.getChannelData(0)).toEqual(canvas.left)
  }
  fixture.restore()
  // A seed rolls the noise of the same name, from 0 up to 1.
  const [canvas, next] = [new Canvas({
    length: 1,
    seed: 'x',
  }), seededNoise('x')]
  expect(canvas.random()).toBe((next() + 1) / 2)
})
