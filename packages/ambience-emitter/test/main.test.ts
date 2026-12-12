import type {NoiseBed, OneShots, Range, ToneBed} from '../src/main.ts'

import {afterEach, beforeEach, expect, jest, spyOn, test} from 'bun:test'

import {absorptionCutoff, loopLength, openCutoff} from 'procedural-audio'

import audioFixture from '../../../test/browserAudioFixture.ts'
import AmbienceEmitter, {AmbienceLoop, OneShots as Shots} from '../src/main.ts'

const beds: ReadonlyArray<NoiseBed> = [
  {
    filter: 'bandpass',
    frequency: 1300,
    stages: 2,
    volume: 0.04,
    sway: [3, 0.25],
    drift: [0.6, 450],
  },
  {
    filter: 'lowpass',
    frequency: 320,
    volume: 0.05,
  },
]
const tones: ReadonlyArray<ToneBed> = [
  {
    frequency: 55,
    beat: 0.3,
    volume: 0.05,
  },
]
/** a loop that keeps the windows it was asked to schedule */
class Wind extends AmbienceLoop {
  readonly windows: Array<Range> = []

  constructor(gain?: number) {
    super({
      id: 'wind',
      title: 'Wind',
      gain,
    })
  }

  protected override get beds() {
    return beds
  }

  protected override get tones() {
    return tones
  }

  protected override schedule(from: number, until: number) {
    this.windows.push([from, until])
    this.chirp(from, 0.03, 0.02, 900, 1400)
    this.burst(from, 0.05, 0.02, 3000)
    this.swell(from, 2, 0.01, 600, {vibrato: [4.5, 5]})
  }

  /** A breath of `duration` seconds at `time`. */
  sigh(time: number, duration: number) {
    this.burst(time, duration, 0.02, 600, 1, duration / 2)
  }

  times(rate: number, from: number, until: number) {
    return [...this.scatter(rate, from, until)]
  }

  varied(range: Range) {
    return this.vary(range)
  }
}
/** a loop of held notes and a voice of its own making */
class Choir extends AmbienceLoop {
  constructor() {
    super({
      id: 'choir',
      title: 'Choir',
    })
  }

  protected override schedule(from: number) {
    this.swell(from, 1, 0.02, 440, {
      attack: 0.05,
      release: 0.2,
    })
    // Let go of before it has risen: it holds from the end of its attack.
    this.swell(from, 0.1, 0.02, 660, {
      attack: 0.05,
      release: 1,
    })
    const buzz = new OscillatorNode(this.context, {
      type: 'sawtooth',
      frequency: 120,
    })
    const formant = new BiquadFilterNode(this.context, {
      type: 'bandpass',
      frequency: 700,
      Q: 6,
    })
    buzz.connect(formant)
    this.play(buzz, from, 0.5, 0.03, {
      attack: 0.02,
      through: formant,
    })
  }
}
/** a loop that sends one bird past the listener the first time it schedules, singing as it sets out */
class Flock extends AmbienceLoop {
  bird?: OneShots

  constructor() {
    super({
      id: 'flock',
      title: 'Flock',
    })
  }

  protected override schedule(from: number) {
    if (this.bird) {
      return
    }
    this.bird = this.flyby(from, 4, {
      from: [-40, 10, 0],
      to: [40, 10, 0],
      hearing: {
        near: 5,
        far: 50,
      },
    })
    this.bird.chirp(from, 0.2, 0.02, 3000, 3600)
  }
}
/** a loop that plays a rendered buffer and a gust on itself the first time it schedules, and tells the context it plays in */
class Gale extends AmbienceLoop {
  readonly buffer = {duration: 0.5} as AudioBuffer
  private blown = false

  constructor() {
    super({
      id: 'gale',
      title: 'Gale',
    })
  }

  get playingIn() {
    return this.context
  }

  protected override schedule(from: number) {
    if (this.blown) {
      return
    }
    this.blown = true
    this.sample(from + 1, this.buffer, 0.3, 2)
    this.sweep(from + 2, 4, 0.5, {
      frequencies: [300, 900, 300],
      levels: [0, 1, 0],
      q: 0.8,
      stages: 2,
    })
  }
}
class Spring extends AmbienceEmitter {
  constructor(rooms?: ReadonlyArray<string>) {
    super({
      id: 'spring',
      title: 'Spring',
      position: [1, 2, 3],
      hearing: {
        near: 1,
        far: 21,
      },
      gain: 0.3,
      rooms,
    })
  }

  protected override get beds() {
    return beds.slice(1)
  }
}
let fixture: ReturnType<typeof audioFixture>
beforeEach(() => {
  jest.useFakeTimers()
  fixture = audioFixture()
})
afterEach(() => {
  fixture.restore()
  jest.useRealTimers()
})
const output = () => ({
  context: fixture.context,
  master: fixture.context.destination,
})
test('constructing a loop is silent, and starting it builds its beds and tones once', () => {
  const wind = new Wind(0.5)
  expect(wind.playing).toBe(false)
  expect(fixture.sources).toEqual([])
  wind.start(output())
  expect(wind.playing).toBe(true)
  const [level, bus] = fixture.gains
  expect(level.gain.value).toBe(0.5)
  expect(bus.gain.value).toBe(0)
  expect(bus.gain.setTargetAtTime).toHaveBeenCalledWith(1, 0, 0.2)
  expect(level.connect).toHaveBeenCalledWith(fixture.context.destination)
  // The first bed passes two filters in a row, the second one.
  expect(fixture.filters.slice(0, 3).map(filter => [filter.type, filter.frequency.value])).toEqual([['bandpass', 1300], ['bandpass', 1300], ['lowpass', 320]])
  // Looping: the swaying bed’s curve and noise and its drift, the plain bed’s noise and the beating tone’s two oscillators.
  const looping = fixture.sources.filter(source => source.loop)
  expect(looping).toHaveLength(4)
  expect(fixture.sources.filter(source => source.frequency.value === 55 || source.frequency.value === 55.3)).toHaveLength(2)
  const count = fixture.sources.length
  wind.start(output())
  expect(fixture.sources).toHaveLength(count)
})
test('one-shots are scheduled in windows that follow each other without a gap', () => {
  const wind = new Wind
  wind.start(output())
  expect(wind.windows).toEqual([[0, 0.25]])
  fixture.context.currentTime = 0.08
  jest.advanceTimersByTime(80)
  fixture.context.currentTime = 0.16
  jest.advanceTimersByTime(80)
  expect(wind.windows.map(([from]) => from)).toEqual([0, 0.25, 0.25 + 0.08])
  for (const [index, [from, until]] of wind.windows.entries()) {
    expect(until).toBeGreaterThan(from)
    expect(from).toBe(index ? wind.windows[index - 1][1] : 0)
  }
  // Timers held back, like in a hidden tab, skip what would already be over.
  fixture.context.currentTime = 5
  jest.advanceTimersByTime(80)
  expect(wind.windows.at(-1)).toEqual([5, 5.25])
})
test('every one-shot releases its nodes when it ends', () => {
  const wind = new Wind
  wind.start(output())
  const shots = fixture.sources.filter(source => source.stop.mock.calls.length)
  // A chirp, a burst, and a swell with its vibrato.
  expect(shots).toHaveLength(4)
  for (const shot of shots) {
    shot.dispatchEvent(new Event('ended'))
    expect(shot.disconnect).toHaveBeenCalled()
  }
})
test('a held one-shot keeps its volume until its release', () => {
  const choir = new Choir
  choir.start(output())
  const [, , held, short] = fixture.gains
  expect(held.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.02, 0.05)
  expect(held.gain.setValueAtTime.mock.calls).toEqual([[0, 0], [0.02, 0.8]])
  expect(held.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.00001, 1)
  expect(short.gain.setValueAtTime.mock.calls).toEqual([[0, 0], [0.02, 0.05]])
  // Without a release, a one-shot dies away right after its attack.
  const wind = new Wind
  wind.start(output())
  const swell = fixture.gains.at(-1)!
  expect(swell.gain.setValueAtTime.mock.calls).toEqual([[0, 0]])
})
test('a one-shot of a subclass’s own sounds through the loop and is released when it ends', () => {
  const choir = new Choir
  choir.start(output())
  const [, bus, , , envelope] = fixture.gains
  const buzz = fixture.sources.find(source => source.type === 'sawtooth')!
  const formant = fixture.filters.find(filter => filter.frequency.value === 700)!
  expect(buzz.connect).toHaveBeenCalledWith(formant)
  expect(formant.connect).toHaveBeenCalledWith(envelope)
  expect(envelope.connect).toHaveBeenCalledWith(bus)
  expect(envelope.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.03, 0.02)
  expect(buzz.start).toHaveBeenCalledWith(0)
  expect(buzz.stop).toHaveBeenCalledWith(0.51)
  buzz.dispatchEvent(new Event('ended'))
  expect(buzz.disconnect).toHaveBeenCalled()
  expect(formant.disconnect).toHaveBeenCalled()
  expect(envelope.disconnect).toHaveBeenCalled()
})
test('a burst that outlasts the shared noise goes round it instead of running out', () => {
  const wind = new Wind
  wind.start(output())
  const count = fixture.sources.length
  wind.sigh(1, 4)
  wind.sigh(1, 9)
  const [short, long] = fixture.sources.slice(count)
  expect(short.loop).toBe(false)
  expect(long.loop).toBe(true)
  expect(long.stop).toHaveBeenCalledWith(10.01)
})
test('stopping fades out, stops what loops and lets go of the output once it has rung out', () => {
  const wind = new Wind
  wind.start(output())
  const [level, bus] = fixture.gains
  const looping = fixture.sources.filter(source => !source.stop.mock.calls.length)
  fixture.context.currentTime = 3
  wind.stop(0.4)
  expect(wind.playing).toBe(false)
  expect(bus.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 3, 0.1)
  for (const source of looping) {
    expect(source.stop).toHaveBeenCalledWith(3.4)
  }
  expect(level.disconnect).not.toHaveBeenCalled()
  fixture.timers[0].dispatchEvent(new Event('ended'))
  expect(level.disconnect).toHaveBeenCalledTimes(1)
  const windows = wind.windows.length
  jest.advanceTimersByTime(800)
  expect(wind.windows).toHaveLength(windows)
  wind.stop()
  // It starts anew on whatever output comes next.
  wind.start(output())
  expect(wind.playing).toBe(true)
})
test('a level set while stopped holds for the next start', () => {
  const wind = new Wind(0.5)
  wind.setLevel(0.2)
  wind.start(output(), 0)
  const [level, bus] = fixture.gains
  expect(level.gain.value).toBeCloseTo(0.1)
  expect(bus.gain.setTargetAtTime).toHaveBeenCalledWith(1, 0, 0)
  fixture.context.currentTime = 1
  wind.setLevel(1, 0.05)
  expect(level.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.5, 1, 0.05)
})
test('scattered times fall into their window at about the asked rate, and varied values into their range', () => {
  const wind = new Wind
  const times = wind.times(30, 10, 110)
  expect(times.length).toBeGreaterThan(2700)
  expect(times.length).toBeLessThan(3300)
  expect(times.every(time => time >= 10 && time < 110)).toBe(true)
  expect(times).toEqual(times.toSorted((a, b) => a - b))
  for (let i = 0; i < 200; i++) {
    const value = wind.varied([450, 3200])
    expect(value).toBeGreaterThanOrEqual(450)
    expect(value).toBeLessThan(3200)
  }
})
test('an emitter is heard through a panner where it stands, with the air between it and the listener', () => {
  const spring = new Spring
  // Unstarted, hearing it builds nothing, but it remembers how muffled it is.
  spring.hear([1, 2, 13])
  expect(spring.playing).toBe(false)
  expect(fixture.panners).toEqual([])
  spring.start(output())
  const [panner] = fixture.panners
  expect(panner.options).toMatchObject({
    panningModel: 'HRTF',
    distanceModel: 'linear',
    refDistance: 1,
    maxDistance: 21,
    positionX: 1,
    positionY: 2,
    positionZ: 3,
  })
  const absorption = fixture.filters.find(filter => filter.Q.value === 0.5)!
  expect(absorption.frequency.value).toBeCloseTo(absorptionCutoff(0.45))
  expect(fixture.gains[0].connect).toHaveBeenCalledWith(panner)
  expect(panner.connect).toHaveBeenCalledWith(absorption)
  expect(absorption.connect).toHaveBeenCalledWith(fixture.context.destination)
  // A listener standing still retunes nothing, one walking up opens it again.
  spring.hear([1, 2, 13])
  spring.hear([1, 2, 13.01])
  expect(absorption.frequency.setTargetAtTime).not.toHaveBeenCalled()
  fixture.context.currentTime = 2
  spring.hear([1, 2, 3.5])
  expect(absorption.frequency.setTargetAtTime).toHaveBeenLastCalledWith(openCutoff, 2, 0.05)
  spring.hear([1, 2, 23], {fading: false})
  expect(absorption.frequency.setTargetAtTime).toHaveBeenLastCalledWith(absorptionCutoff(0.95), 2, 0)
})
test('an emitter heard from farther away is quieter, and silent outside its rooms', () => {
  const spring = new Spring(['lobby'])
  const {far, near} = spring.hearing
  expect(spring.strengthAt([1 + near / 2, 2, 3], 'lobby')).toBe(1)
  expect(spring.strengthAt([1 + (near + far) / 2, 2, 3], 'lobby')).toBeCloseTo(0.5)
  expect(spring.strengthAt([1, 2, 3], 'vesper')).toBe(0)
  expect(spring.strengthAt([1, 2, 3])).toBe(1)
  expect(spring.isInside('lobby')).toBe(true)
  expect(spring.isInside('vesper')).toBe(false)
  const everywhere = new Spring
  expect(everywhere.isInside('vesper')).toBe(true)
  expect(everywhere.strengthAt([1, 2, 3], 'vesper')).toBe(1)
})
test('an emitter fades out and in again as the listener leaves and enters its rooms, or cuts without fading', () => {
  const spring = new Spring(['lobby'])
  const setLevel = spyOn(spring, 'setLevel')
  spring.hear([0, 0, 0], {room: 'vesper'})
  spring.hear([0, 0, 0], {
    room: 'lobby',
    fading: false,
  })
  spring.hear([0, 0, 0], {
    room: 'lobby',
    fading: false,
  })
  // Without a room, it stays as it is.
  spring.hear([0, 0, 0])
  spring.hear([0, 0, 0], {
    room: 'vesper',
    fading: false,
  })
  expect(setLevel.mock.calls).toEqual([[0, undefined], [1, 0], [0, 0]])
})
test('something flying past sounds its one-shots along its way into the loop, and lets go of its way once the last of them has arrived', () => {
  const flock = new Flock
  flock.start(output())
  const [, bus] = fixture.gains
  const [travel] = fixture.delays
  const [panner] = fixture.stereoPanners
  // The way runs from its level through the air and the panner into its travel, which ends in the loop’s bus.
  expect(travel.connect).toHaveBeenCalledWith(bus)
  const level = fixture.gains.find(gain => gain.gain.setValueCurveAtTime.mock.calls.length)!
  const envelope = fixture.gains.at(-1)!
  expect(envelope.connect).toHaveBeenCalledWith(level)
  expect(envelope.connect).not.toHaveBeenCalledWith(bus)
  // A song begun late in its flight holds its way open past its end.
  const flight = Math.hypot(40, 10) / 343
  flock.bird!.chirp(4 + flight - 0.1, 1, 0.02, 3000)
  const [timer] = fixture.timers
  expect(timer.stop.mock.calls[0][0]).toBeCloseTo(4 + flight)
  fixture.context.currentTime = 4 + flight
  timer.dispatchEvent(new Event('ended'))
  expect(travel.disconnect).not.toHaveBeenCalled()
  const [, wait] = fixture.timers
  expect(wait.stop.mock.calls[0][0]).toBeCloseTo(4 + flight - 0.1 + 1.01 + travel.delayTime.maxValue)
  fixture.context.currentTime = wait.stop.mock.calls[0][0]!
  wait.dispatchEvent(new Event('ended'))
  expect(travel.disconnect).toHaveBeenCalledTimes(1)
  expect(panner.disconnect).toHaveBeenCalledTimes(1)
  expect(level.disconnect).toHaveBeenCalledTimes(1)
  expect(bus.disconnect).not.toHaveBeenCalled()
})
test('a sample plays its buffer once at its volume and pace, a sweep its noise through filters that follow its curves, and both let go when they end', () => {
  const gale = new Gale
  gale.start(output())
  expect(gale.playingIn).toBe(fixture.context)
  const [, bus] = fixture.gains
  const [sample, gust] = fixture.sources.filter(source => source.start.mock.calls.length)
  expect(sample.buffer).toBe(gale.buffer as never)
  expect(sample.playbackRate.value).toBe(2)
  expect(sample.start).toHaveBeenCalledWith(1)
  // It ends by itself, with its buffer.
  expect(sample.stop).not.toHaveBeenCalled()
  const level = fixture.gains.find(gain => gain.gain.value === 0.3)!
  expect(sample.connect).toHaveBeenCalledWith(level)
  expect(level.connect).toHaveBeenCalledWith(bus)
  expect(gust.loop).toBe(true)
  const [[when, offset]] = gust.start.mock.calls
  expect(when).toBe(2)
  expect(offset).toBeGreaterThanOrEqual(0)
  expect(offset).toBeLessThan(loopLength)
  // Its levels fall silent over one more step, by 8 s, and its noise runs on a little after.
  expect(gust.stop.mock.calls[0][0]).toBeCloseTo(8.1)
  const stages = fixture.filters.filter(filter => filter.frequency.setValueCurveAtTime.mock.calls.length)
  expect(stages.map(stage => [stage.type, stage.Q.value])).toEqual([['bandpass', 0.8], ['bandpass', 0.8]])
  for (const stage of stages) {
    const [[frequencies, start, duration]] = stage.frequency.setValueCurveAtTime.mock.calls
    expect([...frequencies, start, duration]).toEqual([300, 900, 300, 2, 4])
  }
  const envelope = fixture.gains.find(gain => gain.gain.setValueCurveAtTime.mock.calls.length)!
  const [[levels, start, duration]] = envelope.gain.setValueCurveAtTime.mock.calls
  expect([...levels, start, duration]).toEqual([0, 0.5, 0, 0, 2, 6])
  // Nothing else is scheduled on it, which would overlap the curve if the context started it late.
  expect(envelope.gain.linearRampToValueAtTime).not.toHaveBeenCalled()
  expect(envelope.gain.setValueAtTime).not.toHaveBeenCalled()
  expect(envelope.connect).toHaveBeenCalledWith(bus)
  for (const source of [sample, gust]) {
    source.dispatchEvent(new Event('ended'))
    expect(source.disconnect).toHaveBeenCalled()
  }
  expect(level.disconnect).toHaveBeenCalled()
  expect(envelope.disconnect).toHaveBeenCalled()
  for (const stage of stages) {
    expect(stage.disconnect).toHaveBeenCalled()
  }
})
test('one-shots keep track of when the last of them ends', () => {
  const shots = new Shots(fixture.context, fixture.destination as unknown as AudioNode)
  expect(shots.end).toBe(0)
  shots.sample(1, {duration: 0.5} as AudioBuffer, 0.3, 2)
  expect(shots.end).toBe(1.25)
  shots.sweep(0.5, 0.2, 0.1, {
    frequencies: [100, 200],
    levels: [0, 0],
  })
  expect(shots.end).toBe(1.25)
  shots.sweep(1, 0.2, 0.1, {
    frequencies: [100, 200],
    levels: [0, 1],
  })
  expect(shots.end).toBeCloseTo(1.5)
  shots.chirp(2, 0.1, 0.1, 3000)
  expect(shots.end).toBeCloseTo(2.11)
})
