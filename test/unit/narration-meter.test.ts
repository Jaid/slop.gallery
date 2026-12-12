import {expect, test} from 'bun:test'

import NarrationMeter, {fineNarrationBands, frequencyLevels, narrationBands} from '../../src/lib/audio/NarrationMeter.ts'

test('frequency bands measure silence, full scale and isolated speech frequencies', () => {
  const frequencies = new Uint8Array(1024)
  expect([...frequencyLevels(frequencies, 48_000, 2048)]).toEqual([0, 0, 0, 0, 0])
  frequencies.fill(255)
  expect([...frequencyLevels(frequencies, 48_000, 2048)]).toEqual([1, 1, 1, 1, 1])
  frequencies.fill(0)
  for (let bin = Math.ceil(500 / (48_000 / 2048)); bin < Math.ceil(2000 / (48_000 / 2048)); bin++) {
    frequencies[bin] = 255
  }
  expect([...frequencyLevels(frequencies, 48_000, 2048)]).toEqual([0, 0, 1, 0, 0])
  const fullScaleFrequencies = new Uint8Array(1024)
  fullScaleFrequencies.fill(255)
  expect([...frequencyLevels(fullScaleFrequencies, 8000, 2048)]).toEqual([1, 1, 1, 1, 0])
})
test('the fine bands tile the voices’ octaves, each gathering bins at common sample rates, and the treble is raised most', () => {
  expect(fineNarrationBands).toHaveLength(9)
  for (const [index, [minimum, maximum]] of fineNarrationBands.entries()) {
    expect(maximum).toBeGreaterThan(minimum)
    if (index) {
      expect(minimum).toBe(fineNarrationBands[index - 1][1])
    }
    for (const sampleRate of [44_100, 48_000]) {
      const binHz = sampleRate / 2048
      expect(Math.ceil(maximum / binHz) - Math.ceil(minimum / binHz)).toBeGreaterThanOrEqual(3)
    }
  }
  const gains = fineNarrationBands.map(([, , gain]) => gain)
  expect(gains.at(-1)).toBe(Math.max(...gains))
  const frequencies = new Uint8Array(1024)
  expect([...frequencyLevels(frequencies, 48_000, 2048, fineNarrationBands)]).toEqual(Array.from({length: 9}, () => 0))
  frequencies.fill(255)
  expect([...frequencyLevels(frequencies, 48_000, 2048, fineNarrationBands)]).toEqual(Array.from({length: 9}, () => 1))
  frequencies.fill(0)
  const [minimum, maximum] = fineNarrationBands[4]
  for (let bin = Math.ceil(minimum / (48_000 / 2048)); bin < Math.ceil(maximum / (48_000 / 2048)); bin++) {
    frequencies[bin] = 255
  }
  expect([...frequencyLevels(frequencies, 48_000, 2048, fineNarrationBands)]).toEqual([0, 0, 0, 0, 1, 0, 0, 0, 0])
})
test('meter reads every band layout into a buffer of its own', () => {
  const context = {
    state: 'running',
    sampleRate: 48_000,
    destination: {},
    createMediaElementSource: () => ({
      connect() {},
      disconnect() {},
    }),
    createAnalyser: () => ({
      context,
      fftSize: 0,
      connect() {},
      disconnect() {},
      getByteFrequencyData: (target: Uint8Array) => target.fill(51),
    }),
  }
  const meter = new NarrationMeter
  const release = meter.connect('story', {
    paused: false,
    ended: false,
    muted: false,
    volume: 1,
  } as HTMLAudioElement, context as unknown as AudioContext)
  const coarse = meter.read('story')
  const fine = meter.read('story', fineNarrationBands)
  expect(coarse).toHaveLength(narrationBands.length)
  expect(fine).toHaveLength(9)
  expect(fine).not.toBe(coarse)
  expect(meter.read('story', fineNarrationBands)).toBe(fine)
  for (const level of Iterator.concat(coarse, fine)) {
    expect(level).toBeCloseTo(0.2)
  }
  release()
  expect([...meter.read('story', fineNarrationBands)]).toEqual(Array.from({length: 9}, () => 0))
})
test('meter routes narration once, clears silence and protects newer connections', () => {
  const routes: Array<unknown> = []
  let disconnected = 0
  const context = {
    state: 'running',
    sampleRate: 48_000,
    destination: {},
    createMediaElementSource: () => ({
      connect: (node: unknown) => routes.push(node),
      disconnect: () => {
        disconnected++
      },
    }),
    createAnalyser: () => ({
      context,
      fftSize: 0,
      connect: (node: unknown) => routes.push(node),
      disconnect: () => {
        disconnected++
      },
      getByteFrequencyData: (target: Uint8Array) => target.fill(128),
    }),
  }
  const meter = new NarrationMeter
  const audio = {
    paused: false,
    ended: false,
    muted: false,
    volume: 0.85,
  }
  const connect = (instanceId = 'story') => meter.connect(instanceId, audio as HTMLAudioElement, context as unknown as AudioContext)
  expect([...meter.read()]).toEqual([0, 0, 0, 0, 0])
  const old = connect()
  expect(routes).toHaveLength(2)
  expect(routes[1]).toBe(context.destination)
  expect(routes[0]).toMatchObject({
    fftSize: 2048,
    smoothingTimeConstant: 0.72,
    minDecibels: -90,
    maxDecibels: -10,
  })
  expect(meter.read('story')[2]).toBeCloseTo(128 / 255)
  for (const property of ['paused', 'ended', 'muted'] as const) {
    audio[property] = true
    expect([...meter.read('story')]).toEqual([0, 0, 0, 0, 0])
    audio[property] = false
  }
  audio.volume = 0
  expect([...meter.read('story')]).toEqual([0, 0, 0, 0, 0])
  audio.volume = 0.85
  context.state = 'suspended'
  expect([...meter.read('story')]).toEqual([0, 0, 0, 0, 0])
  context.state = 'running'
  const latest = connect()
  old()
  expect(meter.read('story')[2]).toBeCloseTo(128 / 255)
  latest()
  expect([...meter.read('story')]).toEqual([0, 0, 0, 0, 0])
  expect(disconnected).toBe(4)
})
test('meter keeps concurrent narration spectra independent by instance ID', () => {
  let magnitude = 64
  const context = {
    state: 'running',
    sampleRate: 48_000,
    destination: {},
    createMediaElementSource: () => ({
      connect() {},
      disconnect() {},
    }),
    createAnalyser: () => {
      const level = magnitude
      return {
        context,
        fftSize: 0,
        connect() {},
        disconnect() {},
        getByteFrequencyData: (target: Uint8Array) => target.fill(level),
      }
    },
  }
  const audio = {
    paused: false,
    ended: false,
    muted: false,
    volume: 0.85,
  } as HTMLAudioElement
  const meter = new NarrationMeter
  const first = meter.connect('first', audio, context as unknown as AudioContext)
  magnitude = 192
  const second = meter.connect('second', audio, context as unknown as AudioContext)
  expect(meter.read('first')[2]).toBeCloseTo(64 / 255)
  expect(meter.read('second')[2]).toBeCloseTo(192 / 255)
  expect(meter.read()[2]).toBeCloseTo(192 / 255)
  first()
  second()
})
test('meter routes decoded narration straight through its analyser and measures it whenever the context runs', () => {
  const routes: Array<unknown> = []
  const context = {
    state: 'running',
    sampleRate: 48_000,
    destination: {},
    createMediaElementSource: () => {
      throw new Error('A decoded narration needs no media element source.')
    },
    createAnalyser: () => ({
      context,
      fftSize: 0,
      connect: (node: unknown) => routes.push(node),
      disconnect() {},
      getByteFrequencyData: (target: Uint8Array) => target.fill(96),
    }),
  }
  let disconnected = 0
  const output = {
    connect: (node: unknown) => routes.push(node),
    disconnect: () => {
      disconnected++
    },
  } as unknown as AudioNode
  const meter = new NarrationMeter
  const release = meter.connect('decoded', output, context as unknown as BaseAudioContext)
  expect(routes).toHaveLength(2)
  expect(routes[1]).toBe(context.destination)
  expect(meter.read('decoded')[2]).toBeCloseTo(96 / 255)
  context.state = 'suspended'
  expect([...meter.read('decoded')]).toEqual([0, 0, 0, 0, 0])
  release()
  expect(disconnected).toBe(1)
})
