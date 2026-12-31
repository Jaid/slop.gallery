import type {Levels, PrepareOptions} from '../src/main.ts'

import {afterEach, beforeEach, expect, test} from 'bun:test'

import audioFixture from '../../../test/browserAudioFixture.ts'
import {drone, glass, harp} from '../src/instruments/main.ts'
import {LoopPlayer, SampleLoop, SoundLoop} from '../src/main.ts'

const parts = ['drone', 'glass', 'harp'] as const
type Part = typeof parts[number]
// twice the rate of the fixture’s context
const sampleRate = 16_000
const makeLoop = (seed = 1000) => new SoundLoop({
  seed,
  duration: 6,
  instruments: {
    drone,
    glass,
    harp,
  },
  sampleRate,
})
const levels: Levels<Part> = {
  drone: 1,
  glass: 0.5,
}
const prepared = makeLoop()
let fixture: ReturnType<typeof audioFixture>
let player: LoopPlayer<Part, SoundLoop<Part>> | undefined
beforeEach(() => {
  fixture = audioFixture()
})
afterEach(() => {
  player?.dispose()
  player = undefined
  fixture.restore()
})
const output = () => ({
  context: fixture.context,
  master: fixture.context.destination,
})
const makePlayer = (options: Partial<ConstructorParameters<typeof LoopPlayer<Part>>[2]> = {}, loop = prepared) => player = new LoopPlayer(output(), loop, {
  levels,
  ...options,
})
/** a player with everything mixed that is heard at its levels */
const readyPlayer = async (...options: Parameters<typeof makePlayer>) => {
  const ready = makePlayer(...options)
  await ready.prepare()
  return ready
}
/** the gain of a part of the run that began last, which has a bus and then a lane for each of them */
const lane = (part: Part) => fixture.gains.at(parts.indexOf(part) - parts.length)!
const bufferOf = (source: typeof fixture.sources[number]) => (source as unknown as {buffer: AudioBuffer}).buffer
const settle = async (check: () => boolean) => {
  while (!check()) {
    await Bun.sleep(2)
  }
}
/** a loop whose samples tell their place in it */
const ramp = (length: number, rate = 8000) => new SampleLoop([Float32Array.from({length}, (_, index) => index)], {sampleRate: rate})
test('every part turned up is a single source that goes round by itself, right where the loop is', async () => {
  const playing = await readyPlayer({position: 2})
  expect(playing.playing).toBe(false)
  expect(playing.position).toBe(2)
  expect(fixture.sources).toHaveLength(0)
  playing.play()
  playing.play()
  expect(playing.playing).toBe(true)
  expect(fixture.sources).toHaveLength(2)
  const [mixed] = playing.loop.mix({drone: 1})
  const [first] = fixture.sources
  expect(first.loop).toBe(true)
  expect(bufferOf(first).getChannelData(0)).toEqual(mixed)
  // At the output’s rate, or Chromium would end it early once it plays slowly, so its seconds are twice as long and it plays twice as fast.
  expect(bufferOf(first).sampleRate).toBe(8000)
  expect(first.start.mock.calls).toEqual([[0.025, 4]])
  expect(first.playbackRate.value).toBe(2)
  // The position follows the clock of the context, round the end.
  fixture.context.currentTime = 1.025
  expect(playing.position).toBeCloseTo(3, 9)
  fixture.context.currentTime = 6.025
  expect(playing.position).toBeCloseTo(2, 9)
  // Nothing more has to be scheduled, however long it plays.
  await Bun.sleep(5)
  expect(fixture.sources).toHaveLength(2)
})
test('pausing holds the position, and playing goes on from there', async () => {
  const playing = await readyPlayer()
  playing.play()
  fixture.context.currentTime = 1.525
  playing.pause()
  // It is heard until the fade begins.
  expect(playing.position).toBeCloseTo(1.525, 9)
  const [{gain}] = fixture.gains
  expect(gain.setValueAtTime.mock.lastCall).toEqual([1, 1.525 + 0.025])
  expect(gain.linearRampToValueAtTime.mock.lastCall).toEqual([0, 1.525 + 0.025 + 0.035])
  for (const source of fixture.sources) {
    expect(source.stop).toHaveBeenCalledWith(1.525 + 0.025 + 0.035)
    source.dispatchEvent(new Event('ended'))
  }
  expect(fixture.gains[0].disconnect).toHaveBeenCalled()
  expect(fixture.destination.disconnect).not.toHaveBeenCalled()
  fixture.context.currentTime = 20
  expect(playing.position).toBeCloseTo(1.525, 9)
  playing.play()
  fixture.context.currentTime = 21.025
  expect(playing.position).toBeCloseTo(2.525, 3)
})
test('scrubbing jumps at once, paused or playing, round either end, without mixing anything again', async () => {
  const playing = await readyPlayer()
  playing.seek(4)
  expect(playing.position).toBe(4)
  expect(fixture.sources).toHaveLength(0)
  playing.seek(-1)
  expect(playing.position).toBe(5)
  playing.play()
  const [drones] = fixture.sources
  playing.seek(7)
  expect(playing.position).toBeCloseTo(1, 9)
  expect(fixture.sources).toHaveLength(4)
  expect(fixture.sources.slice(0, 2).every(source => source.stop.mock.calls.length === 1)).toBe(true)
  expect(bufferOf(fixture.sources[2])).toBe(bufferOf(drones))
  expect(fixture.sources[2].start.mock.calls).toEqual([[0.025, 2]])
  // Also not by going back to the same loop.
  playing.pause()
  playing.setLoop(playing.loop, 3)
  playing.play()
  expect(bufferOf(fixture.sources[4])).toBe(bufferOf(drones))
  expect(playing.position).toBe(3)
})
test('levels glide, and a part turned up from silence joins where the loop has got to', async () => {
  const playing = await readyPlayer()
  playing.play()
  fixture.context.currentTime = 0.1
  playing.setLevels({drone: 0.3})
  expect(lane('drone').gain.setTargetAtTime.mock.lastCall!.slice(0, 2)).toEqual([0.3, 0.125])
  expect(lane('glass').gain.setTargetAtTime.mock.lastCall!.slice(0, 2)).toEqual([0, 0.125])
  playing.setLevels({
    drone: 0.3,
    harp: 1,
  })
  expect(lane('harp').gain.value).toBe(0)
  await settle(() => fixture.sources.length === 3)
  const harps = fixture.sources[2]
  expect(harps.connect).toHaveBeenCalledWith(lane('harp'))
  expect(harps.start.mock.calls[0][0]).toBeCloseTo(0.125, 9)
  // a tenth of a second into the loop, which is twice as much in the buffer
  expect(harps.start.mock.calls[0][1]).toBeCloseTo(0.2, 9)
  expect(lane('harp').gain.setTargetAtTime.mock.lastCall!.slice(0, 2)).toEqual([1, 0.125])
  // One that is there already does not start again.
  playing.setLevels(levels)
  expect(fixture.sources).toHaveLength(3)
})
test('a part heard before is there at once after a seek', async () => {
  const playing = await readyPlayer({levels: {
    ...levels,
    harp: 1,
  }})
  playing.setLevels(levels)
  playing.play()
  expect(fixture.sources).toHaveLength(2)
  playing.setLevels({
    ...levels,
    harp: 0.2,
  })
  expect(fixture.sources).toHaveLength(3)
  expect(lane('harp').gain.setTargetAtTime.mock.lastCall![0]).toBe(0.2)
})
test('a part that is there before its turn to join does not start twice', async () => {
  let mixed = 0
  /** takes its time for the run, which can give up, but not for whoever prepares it ahead */
  class SlowLoop extends SampleLoop {
    override mix(...options: Parameters<SampleLoop['mix']>) {
      mixed++
      return super.mix(...options)
    }

    override async prepare(_levels?: Levels, {signal}: PrepareOptions = {}) {
      if (signal) {
        await Bun.sleep(5)
      }
    }
  }
  const playing = new LoopPlayer(output(), new SlowLoop([new Float32Array(100)], {sampleRate}))
  playing.play()
  await playing.prepare()
  playing.setLevels({sound: 0.5})
  expect(fixture.sources).toHaveLength(1)
  await Bun.sleep(15)
  expect(fixture.sources).toHaveLength(1)
  expect(mixed).toBe(1)
  playing.dispose()
})
test('another take crosses over once it is ready, and the last one asked for wins', async () => {
  const playing = await readyPlayer()
  const {loop} = playing
  playing.play()
  const first = playing.swap(loop.reroll(1))
  expect(playing.loop).toBe(loop)
  const second = playing.swap(loop.reroll(2))
  expect(await first).toBe(false)
  expect(await second).toBe(true)
  expect(playing.loop.seed).toBe(2)
  expect(playing.playing).toBe(true)
  // Both parts of it are there right away.
  expect(fixture.sources).toHaveLength(4)
  expect(bufferOf(fixture.sources[2]).getChannelData(0)).toEqual(playing.loop.mix({drone: 1})[0])
  const third = playing.swap(loop.reroll(3))
  playing.dispose()
  expect(await third).toBe(false)
  expect(playing.loop.seed).toBe(2)
  expect(playing.playing).toBe(false)
})
test('asking for the same loop again goes on with what is mixed of it', async () => {
  const playing = await readyPlayer()
  const next = makeLoop(5)
  let mixed = 0
  const mix = next.mix.bind(next)
  next.mix = (at, options) => {
    mixed += options!.count!
    return mix(at, options)
  }
  const first = playing.swap(next)
  await settle(() => mixed > 0)
  const second = playing.swap(next)
  expect([await first, await second]).toEqual([false, true])
  // each of its two parts once
  expect(mixed).toBe(2 * next.length)
})
test('what is given up in the moment it is ready stays silent', async () => {
  // Mixed already, so it is ready without ever waiting.
  const playing = await readyPlayer()
  playing.play()
  const swapped = playing.swap(prepared)
  playing.dispose()
  const before = fixture.sources.length
  expect(await swapped).toBe(false)
  expect(playing.playing).toBe(false)
  expect(fixture.sources).toHaveLength(before)
})
test('a part not mixed yet is so between frames, then glides in, unless it is given up', async () => {
  const cold = makeLoop(4)
  const playing = makePlayer({}, cold)
  playing.play()
  expect(playing.playing).toBe(true)
  expect(fixture.sources).toHaveLength(0)
  expect(lane('drone').gain.value).toBe(0)
  fixture.context.currentTime = 0.6
  await settle(() => fixture.sources.length === 2)
  expect(lane('drone').gain.setTargetAtTime.mock.lastCall!.slice(0, 2)).toEqual([1, 0.625])
  expect(lane('glass').gain.setTargetAtTime.mock.lastCall!.slice(0, 2)).toEqual([0.5, 0.625])
  for (const source of fixture.sources) {
    expect(source.start.mock.calls[0][0]).toBeCloseTo(0.625, 9)
    expect(source.start.mock.calls[0][1]).toBeCloseTo(1.2, 9)
  }
  playing.setLevels({harp: 1})
  playing.pause()
  await cold.prepare({harp: 1})
  await Bun.sleep(10)
  expect(fixture.sources).toHaveLength(2)
})
test('the speed glides evenly in pitch, and the position adds up what is really played', async () => {
  const playing = new LoopPlayer(output(), ramp(80_000))
  await playing.prepare()
  playing.play()
  const [{playbackRate}] = fixture.sources
  expect(playbackRate.value).toBe(1)
  fixture.context.currentTime = 1.024
  playing.setRate(4, {
    ease: share => share ** 2,
    seconds: 0.512,
  })
  // It holds on the first 128 samples it can and glides from the next.
  expect(playbackRate.cancelAndHoldAtTime.mock.lastCall).toEqual([1.056])
  const [curve, at, seconds] = playbackRate.setValueCurveAtTime.mock.lastCall!
  expect(at).toBeCloseTo(1.072, 12)
  expect(seconds).toBeCloseTo(0.512, 12)
  expect(curve).toHaveLength(33)
  expect(curve[0]).toBe(1)
  expect(curve[16]).toBeCloseTo(4 ** 0.25, 6)
  expect(curve[32]).toBe(4)
  expect(playing.rate).toBe(1)
  let travel = 1.072 - 0.025
  for (const [index, rate] of curve.entries()) {
    fixture.context.currentTime = 1.072 + index * 0.016
    expect(playing.position).toBeCloseTo(travel, 6)
    expect(playing.rate).toBeCloseTo(rate, 9)
    travel += rate * 0.016
  }
  fixture.context.currentTime += 0.5
  expect(playing.position).toBeCloseTo((travel + 4 * 0.484) % 10, 6)
  playing.dispose()
})
test('a change in the middle of a glide goes on from the rate it has got to, and curves never touch', async () => {
  const playing = new LoopPlayer(output(), ramp(80_000))
  await playing.prepare()
  playing.play()
  const [{playbackRate}] = fixture.sources
  let last = 0
  for (const [time, rate, seconds] of [[0.2, 2, 1], [0.6, 0.5, 0.7], [0.61, 3, 0.4], [0.9, 1, undefined], [0.91, 2, 0.3]] as const) {
    fixture.context.currentTime = time
    const {rate: before} = playing
    const curves = playbackRate.setValueCurveAtTime.mock.calls.length
    playing.setRate(rate, {seconds})
    const [held] = playbackRate.cancelAndHoldAtTime.mock.lastCall!
    expect(held).toBeGreaterThanOrEqual(time + 0.025 - 1e-9)
    if (seconds) {
      const [curve, at] = playbackRate.setValueCurveAtTime.mock.lastCall!
      expect(playbackRate.setValueCurveAtTime.mock.calls).toHaveLength(curves + 1)
      expect(at).toBeCloseTo(held + 0.016, 9)
      // Not far from where it was 25 ms ago.
      expect(Math.abs(Math.log2(curve[0] / before))).toBeLessThan(0.25)
    } else {
      const [value, at] = playbackRate.setValueAtTime.mock.lastCall!
      expect(value).toBe(1)
      expect(at).toBeCloseTo(held + 0.016, 3)
    }
    // It never stops telling where it is.
    expect(playing.position).toBeGreaterThan(last)
    last = playing.position
  }
  expect(playbackRate.cancelAndHoldAtTime.mock.calls).toHaveLength(5)
  // Where it already goes, there is nothing to change.
  playing.setRate(2)
  expect(playbackRate.cancelAndHoldAtTime.mock.calls).toHaveLength(5)
  for (const rate of [0, -1, Number.NaN, Infinity]) {
    expect(() => playing.setRate(rate)).toThrow(RangeError)
    expect(() => new LoopPlayer(output(), ramp(10), {rate})).toThrow(RangeError)
  }
  playing.dispose()
})
test('what starts within a glide takes the rest of it, and what is paused has it over with', async () => {
  const playing = new LoopPlayer(output(), ramp(80_000))
  await playing.prepare()
  playing.play()
  playing.setRate(4, {seconds: 1.6})
  const [whole, began] = fixture.sources[0].playbackRate.setValueCurveAtTime.mock.lastCall!
  fixture.context.currentTime = 0.8
  playing.seek(3)
  const {playbackRate} = fixture.sources[1]
  const [rest, at] = playbackRate.setValueCurveAtTime.mock.lastCall!
  const skipped = Math.round((at - began) / 0.016)
  expect(rest).toEqual(whole.slice(skipped))
  // It begins with the rate that is there already, so it doesn’t matter if it sets in late.
  expect(playbackRate.value).toBe(rest[0])
  expect(at).toBeLessThanOrEqual(0.825)
  fixture.context.currentTime = 1
  playing.pause()
  expect(playing.rate).toBe(4)
  playing.play()
  expect(fixture.sources[2].playbackRate.value).toBe(4)
  expect(fixture.sources[2].playbackRate.setValueCurveAtTime).not.toHaveBeenCalled()
  // While paused, any other rate is there right away.
  playing.pause()
  playing.setRate(0.5, {seconds: 3})
  expect(playing.rate).toBe(0.5)
  playing.dispose()
})
test('finished samples loop like anything else, from a buffer or plain, in one channel or two', () => {
  const loop = new SampleLoop([Float32Array.of(1, 2, 3, 4), Float32Array.of(5, 6, 7, 8)], {sampleRate})
  expect(loop.parts).toEqual(['sound'])
  expect(loop.isPrepared()).toBe(true)
  expect(loop.mix({sound: 0.5}, {
    count: 6,
    start: -1,
  }).map(channel => [...channel])).toEqual([[2, 0.5, 1, 1.5, 2, 0.5], [4, 2.5, 3, 3.5, 4, 2.5]])
  expect([...loop.mix({sound: 1}, {
    count: 3,
    stride: 3,
  })[0]]).toEqual([1, 4, 3])
  expect([...loop.mix({})[0]]).toEqual([0, 0, 0, 0])
  expect([...loop.peaks({sound: 1}, 2)]).toEqual([6, 8])
  const buffer = loop.toBuffer(fixture.context, {sound: 1})
  const again = new SampleLoop(buffer)
  expect(again).toMatchObject({
    length: 4,
    sampleRate,
  })
  expect(again.mix({sound: 1})).toEqual(loop.mix({sound: 1}))
  // A single channel is heard in both ears.
  const [left, right] = ramp(5).mix({sound: 1})
  expect(left).toEqual(right)
  // The whole of it comes round as it is.
  expect([...left]).toEqual([0, 1, 2, 3, 4])
})
test('any stretch of finished samples loops without a click', () => {
  const rate = 8000
  // It ends on another phase than it begins, so its join would jump.
  const wave = Float32Array.from({length: rate}, (_, index) => Math.cos(2 * Math.PI * 100 * index / rate))
  const steepest = 2 * Math.PI * 100 / rate
  const stepsOf = ([left]: ReadonlyArray<Float32Array>) => left.map((sample, index) => Math.abs(sample - left.at(index - 1)!))
  const jump = (options: ConstructorParameters<typeof SampleLoop>[1]) => {
    const loop = new SampleLoop([wave], {
      sampleRate: rate,
      ...options,
    })
    const steps = stepsOf(loop.mix({sound: 1}))
    return [loop.length, steps.reduce((most, step) => Math.max(most, step), 0) / steepest]
  }
  // As long as asked, however it is joined: from what leads up to it, from what follows or, with neither, over silence.
  for (const [start, end, length] of [[0.25, 0.755, 4040], [0, 0.505, 4040], [0, 0.995, 7960]]) {
    const [cut, rough] = jump({
      end,
      fade: 0,
      start,
    })
    const [joined, smooth] = jump({
      end,
      start,
    })
    expect(cut).toBe(length)
    expect(joined).toBe(length)
    expect(rough).toBeGreaterThan(4)
    expect(smooth).toBeLessThan(3)
  }
  // The rest of it is left alone, and so are the samples it was made from.
  const stretch = new SampleLoop([wave], {
    end: 0.755,
    sampleRate: rate,
    start: 0.25,
  })
  const [left] = stretch.mix({sound: 1})
  expect(left.subarray(0, 3960)).toEqual(wave.subarray(2000, 5960))
  expect(wave[6039]).toBeCloseTo(Math.cos(2 * Math.PI * 100 * 6039 / rate), 6)
  for (const [start, end] of [[0.5, 0.5], [0.6, 0.5], [-0.1, 0.5], [0.5, 1.1]]) {
    expect(() => new SampleLoop([wave], {
      end,
      sampleRate: rate,
      start,
    })).toThrow(RangeError)
  }
})
test('a player without levels plays every part as it is', async () => {
  const playing = new LoopPlayer(output(), new SampleLoop([Float32Array.of(0.1, 0.2), Float32Array.of(0.3, 0.4)], {sampleRate}))
  await playing.prepare()
  playing.play()
  expect(fixture.gains[1].gain.value).toBe(1)
  expect(bufferOf(fixture.sources[0]).getChannelData(1)).toEqual(Float32Array.of(0.3, 0.4))
  playing.dispose()
})
