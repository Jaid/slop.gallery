import type {GazeCue, GazeVoicing} from '../../src/lib/audio/gazeVoices.ts'
import type {GazeMoment} from '../../src/lib/gallery/interpretation/Gaze.ts'
import type {Dart} from '../../src/lib/gallery/interpretation/ScanPath.ts'
import type {Vec3} from '../../src/lib/gallery/types.ts'
import type {Voice} from 'procedural-audio'

import {afterEach, describe, expect, test} from 'bun:test'

import {absorptionCutoff, hearingShare, noise, osc} from 'procedural-audio'

import Eyelid from '../../src/eye_arrivals/Eyelid.ts'
import Liquid from '../../src/eye_arrivals/Liquid.ts'
import GazeSound, {gazeCue, gazeHearing, paceOf} from '../../src/lib/audio/GazeSound.ts'
import gazeVoices from '../../src/lib/audio/gazeVoices.ts'
import feel from '../../src/lib/gallery/interpretation/feel.ts'
import audioFixture, {node, param} from './audioFixture.ts'

const moments = ['dart', 'land', 'glance', 'return'] as const
/** the arrival the eye pops in and vanishes by, which tells how either sounds */
const arrival = new Liquid
/** The seconds from a recipe’s start until it falls silent. */
const lengthOf = (voices: ReadonlyArray<Voice>) => Math.max(0, ...voices.map(voice => (voice.delay ?? 0) + voice.duration))
/** The loudest a voice may be: a tone up to a tenth, noise, which a filter leaves only some of its band of, up to 0.3. */
const loudestOf = (voice: Voice) => (voice.kind === 'oscillator' ? 0.1 : 0.3)
/** A dart `distance` work sizes long, as long as the feel makes it. */
const dartOf = (distance: number): Dart => ({
  distance,
  duration: feel.saccade + feel.saccadeSpan * distance,
})
/** a moment of the gaze as the feel times it, a dart `distance` work sizes long, by default a third of the work’s size */
const cueOf = (variation: number, distance = 1 / 3): GazeCue => gazeCue({
  kind: 'dart',
  ...dartOf(distance),
}, variation)
/** the feel as it ships, which every test leaves it at */
const tuned = structuredClone(feel)
/** darts from the shortest the eye makes to across the whole work, the slowest and the fastest */
const reaches = [0.06, 1 / 3, 1.2]
describe('gaze voices', () => {
  test('sound every moment in plain voices within hearing, each audible and none near clipping', () => {
    for (const moment of moments) {
      for (const [variation, distance] of [-1, 0, 0.5, 1].flatMap(shade => reaches.map(reach => [shade, reach]))) {
        for (const voice of gazeVoices[moment](cueOf(variation, distance))) {
          expect(voice.volume).toBeGreaterThan(0)
          expect(voice.volume).toBeLessThan(loudestOf(voice))
          expect(voice.duration).toBeGreaterThan(0)
          expect(voice.delay ?? 0).toBeGreaterThanOrEqual(0)
          expect(voice.attack ?? 0.003).toBeLessThan(voice.duration)
          for (const pitch of [voice.filter?.frequency, voice.filter?.endFrequency, ...voice.kind === 'oscillator' ? [voice.frequency, voice.endFrequency] : []]) {
            if (pitch === undefined) {
              continue
            }
            expect(pitch).toBeGreaterThanOrEqual(20)
            expect(pitch).toBeLessThanOrEqual(18_000)
          }
        }
      }
    }
  })
  test('ring out soon after the eye popped in, vanished, darted or landed', () => {
    const cue = cueOf(0)
    for (const [voices, within] of [[gazeVoices.appear(arrival), 1.8], [gazeVoices.leave(arrival), 1.5], [gazeVoices.dart(cue), cue.duration + 0.2], [gazeVoices.land(cue), 0.6]] as const) {
      expect(voices.length).toBeGreaterThan(0)
      expect(lengthOf(voices)).toBeLessThanOrEqual(within)
    }
  })
  test('hold the beam alone, from the start and long enough to loop, and stay silent as the eye glances', () => {
    expect(gazeVoices.shine.length).toBeGreaterThan(0)
    expect(gazeVoices.rest).toEqual([])
    expect(gazeVoices.motion).toEqual([])
    for (const voice of gazeVoices.shine) {
      expect(voice.delay ?? 0).toBe(0)
      expect(voice.duration).toBeGreaterThanOrEqual(1)
      expect(voice.volume).toBeLessThan(loudestOf(voice))
    }
    for (const moment of ['glance', 'return'] as const) {
      expect(gazeVoices[moment](cueOf(0.3))).toEqual([])
    }
  })
})
describe('gaze cue', () => {
  test('tells how fast a dart is, as a share of a dart across the whole work’s', () => {
    expect(paceOf(dartOf(1))).toBeCloseTo(1)
    expect(paceOf(dartOf(2))).toBe(1)
    // A dart half as far takes less than half as long.
    expect(paceOf(dartOf(0.5))).toBeCloseTo(0.5 * (feel.saccade + feel.saccadeSpan) / (feel.saccade + feel.saccadeSpan * 0.5))
    expect(paceOf(dartOf(0.06))).toBeLessThan(paceOf(dartOf(0.5)))
  })
  test('has a dart and the landing after it sound the higher and the louder the faster the eye moves, a middling one as its recipe has it', () => {
    const fast = dartOf(1.2)
    for (const kind of ['dart', 'land'] as const) {
      const cue = gazeCue({
        kind,
        ...fast,
      }, 0)
      expect(cue).toMatchObject(fast)
      expect(cue.pitch).toBeCloseTo(2 ** (feel.skimPitch * (paceOf(fast) - 0.5)))
      expect(cue.loudness).toBeCloseTo(10 ** (feel.skimLoudness * (paceOf(fast) - 0.5) / 20))
    }
    const middling = gazeCue({
      kind: 'dart',
      distance: 0.5,
      duration: 0.5 * (feel.saccade + feel.saccadeSpan) * 2,
    }, 0)
    expect(middling.pace).toBeCloseTo(0.5)
    expect(middling.pitch).toBeCloseTo(1)
    expect(middling.loudness).toBeCloseTo(1)
    // Any other moment sounds as its recipe has it.
    expect(gazeCue({kind: 'glance'}, 0.4)).toEqual({
      distance: 0,
      duration: 0,
      pace: 0.5,
      pitch: 1,
      loudness: 1,
      variation: 0.4,
    })
    // As far as the feel has them follow the speed.
    feel.skimPitch = 0
    feel.skimLoudness = 0
    expect(gazeCue({
      kind: 'dart',
      ...fast,
    }, 0)).toMatchObject({
      pitch: 1,
      loudness: 1,
    })
  })
  test('has the game whir the higher and the louder the faster the eye darts', () => {
    const slow = gazeVoices.dart(cueOf(0, 0.06))[0] as Voice & {frequency: number}
    const fast = gazeVoices.dart(cueOf(0, 1.2))[0] as Voice & {frequency: number}
    const span = paceOf(dartOf(1.2)) - paceOf(dartOf(0.06))
    expect(fast.frequency / slow.frequency).toBeCloseTo(2 ** (feel.skimPitch * span))
    expect(fast.volume / slow.volume).toBeCloseTo(10 ** (feel.skimLoudness * span / 20))
    expect(fast.duration).toBeGreaterThan(slow.duration)
  })
})
/** a voicing whose parts the tests can tell apart: one tone for each layer and a few moments, the rest silent */
const plain: GazeVoicing = {
  appear: () => [osc(440, 0.5, 0.01)],
  dart: () => [],
  land: () => [osc(880, 0.1, 0.002)],
  glance: () => [],
  return: () => [],
  leave: () => [osc(330, 0.8, 0.01)],
  shine: [osc(110, 2, 0.001)],
  rest: [osc(220, 2, 0.001)],
  motion: [
    noise(2, 0.01, {
      type: 'bandpass',
      frequency: 2000,
    }),
  ],
}
const game = {...gazeVoices}
const constructors = ['GainNode', 'PannerNode', 'BiquadFilterNode'] as const
const originals = Object.fromEntries(constructors.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]))
afterEach(() => {
  Object.assign(gazeVoices, game)
  Object.assign(feel, tuned)
  for (const name of constructors) {
    const original = originals[name]
    if (original) {
      Object.defineProperty(globalThis, name, original)
    } else {
      Reflect.deleteProperty(globalThis, name)
    }
  }
})
/** A gaze’s sound on the fixture’s context, its eye at `eye` and the listener at `listener`, with the nodes it made itself: its hearing path’s panners and absorptions (its lowpass) and its buses; those of its playbacks are the fixture’s. */
function setup(eye: Vec3 = [0, 1.5, -2], listener: Vec3 = [0, 1.5, 10]) {
  const fixture = audioFixture()
  const [x, y, z] = listener
  Object.assign(fixture.context, {
    listener: {
      positionX: {value: x},
      positionY: {value: y},
      positionZ: {value: z},
    },
  })
  const made = {
    panners: [] as Array<ReturnType<typeof node> & Record<'positionX' | 'positionY' | 'positionZ', ReturnType<typeof param>>>,
    absorptions: [] as Array<ReturnType<typeof node> & {frequency: ReturnType<typeof param>}>,
    buses: [] as Array<ReturnType<typeof node> & {gain: ReturnType<typeof param>}>,
  }
  const define = (name: typeof constructors[number], build: (options: Record<string, number>) => object) => {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      value: class {
        constructor(_context: unknown, options: Record<string, number> = {}) {
          return build(options)
        }
      },
    })
  }
  define('PannerNode', ({positionX, positionY, positionZ}) => {
    const panner = {
      ...node(),
      positionX: param(),
      positionY: param(),
      positionZ: param(),
    }
    panner.positionX.value = positionX
    panner.positionY.value = positionY
    panner.positionZ.value = positionZ
    made.panners.push(panner)
    return panner
  })
  define('BiquadFilterNode', ({frequency}) => {
    const filter = {
      ...node(),
      frequency: param(),
    }
    filter.frequency.value = frequency
    made.absorptions.push(filter)
    return filter
  })
  define('GainNode', () => {
    const gain = {
      ...node(),
      gain: param(),
    }
    made.buses.push(gain)
    return gain
  })
  Object.assign(gazeVoices, plain)
  const sound = new GazeSound({
    context: fixture.context as unknown as BaseAudioContext,
    master: fixture.context.destination as unknown as AudioNode,
  }, eye)
  return {
    ...fixture,
    ...made,
    sound,
  }
}
/** what of a gaze its sound follows */
const gazeOf = (power: number, settled: number, told: Array<GazeMoment> = []) => ({
  moments: told,
  power,
  settled,
})
describe('gaze sound', () => {
  test('is heard from the eye as it drifts, the air taking the more of its highs the farther the listener stands', () => {
    const {absorptions, context, panners, sound} = setup([0, 1.5, -2], [0, 1.5, 10])
    expect(panners).toHaveLength(1)
    const [panner] = panners
    expect([panner.positionX.value, panner.positionY.value, panner.positionZ.value]).toEqual([0, 1.5, -2])
    sound.follow([0.2, 1.6, -2], gazeOf(0, 1))
    expect(panner.positionX.setTargetAtTime).toHaveBeenLastCalledWith(0.2, 0, 0.025)
    expect(panner.positionY.setTargetAtTime).toHaveBeenLastCalledWith(1.6, 0, 0.025)
    const far = absorptionCutoff(hearingShare([0.2, 1.6, -2], [0, 1.5, 10], gazeHearing))
    expect(absorptions[0].frequency.setTargetAtTime).toHaveBeenLastCalledWith(far, 0, 0.1)
    Object.assign(context, {
      listener: {
        positionX: {value: 0},
        positionY: {value: 1.5},
        positionZ: {value: 0},
      },
    })
    sound.follow([0.2, 1.6, -2], gazeOf(0, 1))
    expect(absorptions[0].frequency.setTargetAtTime.mock.lastCall![0]).toBeGreaterThan(far)
  })
  test('holds its beam as bright as it shines, the eye’s rest while it rests and its motion while it darts on', () => {
    const {gains, sound, sources} = setup()
    sound.follow([0, 1.5, -2], gazeOf(0.8, 0.25))
    // Each layer is a playback of one voice: its bus and the voice’s envelope.
    expect(sources).toHaveLength(3)
    const [shine, rest, motion] = [gains[0], gains[2], gains[4]]
    expect(shine.gain.value).toBe(0)
    expect(shine.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.8, 0, 0.025)
    expect(rest.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.2, 0, 0.025)
    expect(motion.gain.setTargetAtTime.mock.lastCall![0]).toBeCloseTo(0.6)
    // Held, they never stop by themselves.
    for (const source of sources) {
      expect(source.stop).not.toHaveBeenCalled()
    }
  })
  test('plays the recipe of every moment the gaze told, and nothing for a silent one', () => {
    const {sources, sound} = setup()
    sound.follow([0, 1.5, -2], gazeOf(0, 1, [{
      kind: 'appear',
      arrival,
    }]))
    expect(sources).toHaveLength(4)
    expect(sources[3].frequency.setValueAtTime).toHaveBeenCalledWith(440, 0)
    sound.follow([0, 1.5, -2], gazeOf(1, 1, [{kind: 'glance'}, {kind: 'return'}]))
    expect(sources).toHaveLength(4)
    sound.follow([0, 1.5, -2], gazeOf(1, 0, [{
      kind: 'dart',
      ...dartOf(0.2),
    }]))
    expect(sources).toHaveLength(4)
    sound.follow([0, 1.5, -2], gazeOf(1, 1, [{
      kind: 'land',
      ...dartOf(0.2),
    }]))
    expect(sources).toHaveLength(5)
  })
  test('has the eye look about in silence while its beam is out, and skim aloud from when it lights', () => {
    const {sources, sound} = setup()
    gazeVoices.dart = () => [osc(660, 0.1, 0.002)]
    const skim: Array<GazeMoment> = [{
      kind: 'dart',
      ...dartOf(0.2),
    }, {
      kind: 'land',
      ...dartOf(0.2),
    }]
    sound.follow([0, 1.5, -2], gazeOf(0, 1, [{
      kind: 'appear',
      arrival,
    }, ...skim]))
    // the three layers and the pop-in, which sounds with the beam out all the same
    expect(sources).toHaveLength(4)
    expect(sources[3].frequency.setValueAtTime).toHaveBeenCalledWith(440, 0)
    sound.follow([0, 1.5, -2], gazeOf(0.01, 1, skim))
    expect(sources).toHaveLength(6)
    expect(sources[4].frequency.setValueAtTime).toHaveBeenCalledWith(660, 0)
    expect(sources[5].frequency.setValueAtTime).toHaveBeenCalledWith(880, 0)
  })
  test('holds its motion as loud as the eye’s dart is fast', () => {
    const {gains, sound} = setup()
    const fast = dartOf(1.2)
    sound.follow([0, 1.5, -2], gazeOf(1, 0.5, [{
      kind: 'dart',
      ...fast,
    }]))
    const motion = gains[4]
    expect(motion.gain.setTargetAtTime.mock.lastCall![0]).toBeCloseTo(0.5 * gazeCue({
      kind: 'dart',
      ...fast,
    }, 0).loudness)
    // It stays as loud as that dart until the next.
    sound.follow([0, 1.5, -2], gazeOf(1, 0.25))
    expect(motion.gain.setTargetAtTime.mock.lastCall![0]).toBeCloseTo(0.75 * gazeCue({
      kind: 'dart',
      ...fast,
    }, 0).loudness)
  })
  test('starts a layer anew as soon as another takes its place, fading out the one it held', () => {
    const {context, sound, sources} = setup()
    sound.follow([0, 1.5, -2], gazeOf(1, 1))
    const shine = sources[0]
    context.currentTime = 1
    gazeVoices.shine = [osc(165, 2, 0.001)]
    sound.follow([0, 1.5, -2], gazeOf(1, 1))
    expect(shine.stop).toHaveBeenCalledWith(1.1)
    expect(sources).toHaveLength(4)
    expect(sources[3].frequency.setValueAtTime).toHaveBeenCalledWith(165, 1)
    // A silent layer holds nothing.
    gazeVoices.rest = []
    sound.follow([0, 1.5, -2], gazeOf(1, 1))
    expect(sources[1].stop).toHaveBeenCalledWith(1.1)
    expect(sources).toHaveLength(4)
  })
  test('hears nothing while its context doesn’t run yet, which would play it all at once as it starts', () => {
    const {context, sources, sound} = setup()
    context.state = 'suspended'
    const landing: GazeMoment = {
      kind: 'land',
      ...dartOf(1 / 3),
    }
    sound.follow([0, 1.5, -2], gazeOf(0, 1, [{
      kind: 'appear',
      arrival,
    }]))
    sound.follow([0, 1.5, -2], gazeOf(1, 1, [landing]))
    expect(sources).toHaveLength(0)
    context.state = 'running'
    sound.follow([0, 1.5, -2], gazeOf(1, 1, [landing]))
    // the three layers, then the landing, but no pop-in long gone
    expect(sources).toHaveLength(4)
    expect(sources[3].frequency.setValueAtTime).toHaveBeenCalledWith(880, 0)
  })
  test('sounds as the voicing it is given, rather than the game’s', () => {
    const {context, sources} = setup()
    const own = new GazeSound({
      context: context as unknown as BaseAudioContext,
      master: context.destination as unknown as AudioNode,
    }, [0, 1.5, -2], {
      ...plain,
      appear: () => [osc(523.25, 0.4, 0.01)],
      shine: [osc(131, 2, 0.001)],
      rest: [],
      motion: [],
    })
    own.follow([0, 1.5, -2], gazeOf(1, 1, [{
      kind: 'appear',
      arrival,
    }]))
    expect(sources).toHaveLength(2)
    expect(sources[0].frequency.setValueAtTime).toHaveBeenCalledWith(131, 0)
    expect(sources[1].frequency.setValueAtTime).toHaveBeenCalledWith(523.25, 0)
  })
  test('pops in and vanishes with the sounds of the arrival each moment tells, whichever it came by or the eye before did', () => {
    const {sources, sound} = setup()
    gazeVoices.appear = ({breach}) => [osc(1000 * breach, 0.5, 0.01)]
    gazeVoices.leave = ({plunge}) => [osc(1000 * plunge, 0.5, 0.01)]
    const eyelid = new Eyelid
    for (const [index, [came, left]] of [[arrival, eyelid], [eyelid, eyelid], [eyelid, arrival]].entries()) {
      sound.follow([0, 1.5, -2], gazeOf(0, 1, [{
        kind: 'appear',
        arrival: came,
      }, {
        kind: 'leave',
        arrival: left,
      }]))
      // After the three layers it holds.
      const [appearing, leaving] = sources.slice(3 + index * 2)
      expect(appearing.frequency.setValueAtTime).toHaveBeenCalledWith(1000 * came.breach, 0)
      expect(leaving.frequency.setValueAtTime).toHaveBeenCalledWith(1000 * left.plunge, 0)
    }
  })
  test('fades out once stopped and lets go of its nodes after the last of its sounds rang out', () => {
    const {absorptions, buses, context, panners, sound, sources, timers} = setup()
    context.currentTime = 1
    sound.follow([0, 1.5, -2], gazeOf(0.5, 1, [{
      kind: 'leave',
      arrival,
    }]))
    sound.stop(0.15)
    for (const source of sources.slice(0, 3)) {
      expect(source.stop).toHaveBeenCalledWith(1.15)
    }
    // The leave’s 0.8 s recipe rings out whole.
    expect(sources[3].stop.mock.calls[0][0]).toBeCloseTo(1.8)
    expect(timers).toHaveLength(1)
    expect(timers[0].stop.mock.calls[0][0]).toBeCloseTo(1.85)
    const [bus] = buses
    expect(bus.disconnect).not.toHaveBeenCalled()
    timers[0].dispatchEvent(new Event('ended'))
    expect(bus.disconnect).toHaveBeenCalled()
    expect(panners[0].disconnect).toHaveBeenCalled()
    expect(absorptions[0].disconnect).toHaveBeenCalled()
    // Stopped, it sounds nothing more.
    sound.follow([0, 1.5, -2], gazeOf(1, 1, [{
      kind: 'appear',
      arrival,
    }]))
    expect(sources).toHaveLength(4)
  })
})
