import type {EyeArrivalId} from '../../src/eye_arrivals/choice.ts'
import type {GazedWork, GazeMoment} from '../../src/lib/gallery/interpretation/Gaze.ts'

import {describe, expect, test} from 'bun:test'

import {Box3, Matrix4, Quaternion, Vector3} from 'three/webgpu'

import ArrivalStage from '../../src/eye_arrivals/base/ArrivalStage.ts'
import {eyeArrivalIds, eyeArrivalRandom, rollEyeArrival} from '../../src/eye_arrivals/choice.ts'
import {eyeArrivals} from '../../src/eye_arrivals/index.ts'
import {forcedEyeArrival, readEyeArrival} from '../../src/eye_arrivals/lib/forcedEyeArrival.ts'
import {arrivalVoicing, eyeArrivalVoices} from '../../src/lib/audio/eyeArrivalVoices.ts'
import gazeVoices from '../../src/lib/audio/gazeVoices.ts'
import Gaze, {eyeRadiusOf} from '../../src/lib/gallery/interpretation/Gaze.ts'
import GazeVisuals from '../../src/lib/gallery/interpretation/GazeVisuals.ts'
import {environmentSeed} from '../../src/lib/gameSeed.ts'

/** a work 0.8 m wide and 1 m high, its image 5 cm behind the wall side of its frame’s face */
const work: GazedWork = {
  width: 0.8,
  height: 1,
  imageDepth: -0.05,
  front: 0.02,
}
/** how wide its frame is, in meters */
const rail = 0.09
const ball = eyeRadiusOf(Math.sqrt(work.width * work.height))
/** where the eye may float: near a corner of the work, past its edge and in front of its middle */
const homes = {
  corner: new Vector3(-0.2, 0.15, 0.4),
  beyond: new Vector3(0.44, -0.55, 0.33),
  middle: new Vector3(0, 0, 0.45),
}
const viewer = new Vector3(0.9, 0.2, 2.4)
const rate = 120
const up = new Vector3(0, 1, 0)
type Frame = {
  position: Vector3
  quaternion: Quaternion
  scale: Vector3
  /** how far the painting moves at most, in the eye’s radii */
  stir: number
}
function arrivalOf(id: EyeArrivalId) {
  const Arrival = eyeArrivals[id]
  return new Arrival
}
function lookAt(from: Vector3, to: Vector3) {
  const quaternion = new Quaternion
  const facing = new Matrix4
  return quaternion.setFromRotationMatrix(facing.lookAt(to, from, up))
}
/** Runs the arrival’s pop-in or its vanishing from its first frame to its last but one, the eye resting at `home`, looking at the work’s middle or at whoever watches. */
function run(id: EyeArrivalId, way: 'appear' | 'vanish', home: Vector3) {
  const arrival = arrivalOf(id)
  const visuals = new GazeVisuals
  const stage = new ArrivalStage(visuals, work)
  const rest = lookAt(home, way === 'appear' ? new Vector3(0, 0, work.imageDepth) : viewer)
  const count = Math.round(arrival[way] * rate)
  const frames = Array.from({length: count - 1}, (_, index): Frame => {
    const progress = (index + 1) / count
    const {eye, surface} = visuals
    eye.position.copy(home)
    eye.quaternion.copy(rest)
    eye.scale.setScalar(ball)
    if (way === 'appear') {
      arrival.comeOut(stage, ball, progress)
    } else {
      arrival.goBack(stage, ball, progress)
    }
    const {arms, bump, collar, first, second, side, skin, twist} = surface.uniforms
    return {
      position: eye.position.clone(),
      quaternion: eye.quaternion.clone(),
      scale: eye.scale.clone(),
      stir: Math.max(...[arms.value.x, bump.value.x, collar.value.y, first.value.y, second.value.y, twist.value.x, side.value * skin.value.z].map(Math.abs)),
    }
  })
  visuals.dispose()
  return {
    frames,
    rest,
  }
}
/** the frame round the work, rail by rail, as far out as its face */
const rails = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, y]) => {
  const middle = new Vector3(x * (work.width + rail) / 2, y * (work.height + rail) / 2, 0)
  const half = new Vector3(x ? rail / 2 : work.width / 2 + rail, y ? rail / 2 : work.height / 2 + rail, work.front)
  return new Box3(middle.clone().sub(half), middle.add(half))
})
/** The moments an eye popped in or began to vanish among those told, each with the arrival it did so by. */
const passagesOf = (told: ReadonlyArray<GazeMoment>) => told.filter(moment => 'arrival' in moment).map(({arrival, kind}) => [kind, arrival.id])
/** The first arrivals a game of the seed rolls. */
function sequenceOf(seed: number, length = 30) {
  const random = eyeArrivalRandom(seed)
  return Array.from({length}, () => rollEyeArrival(random))
}
describe('the environment’s eye arrivals', () => {
  test('roll one after the other, every seed its own sequence, the same every time, each arrival about as often as the others', () => {
    expect(Object.keys(eyeArrivals)).toEqual([...eyeArrivalIds])
    expect(sequenceOf(0)).toEqual(sequenceOf(0))
    expect(sequenceOf(1)).not.toEqual(sequenceOf(0))
    // Within a game as among the first ones of many.
    for (const rolled of [sequenceOf(0, 1000), Array.from({length: 1000}, (_, seed) => sequenceOf(seed, 1)[0])]) {
      for (const id of eyeArrivalIds) {
        expect(rolled.filter(candidate => candidate === id).length).toBeWithin(150, 250)
      }
    }
  })
  test('give way to the one the query asks for, whatever the seed rolls', () => {
    for (const id of eyeArrivalIds) {
      expect(readEyeArrival(`http://localhost/?eye_arrival=${id}`)).toBe(id)
      const random = eyeArrivalRandom(77)
      expect(Array.from({length: 10}, () => rollEyeArrival(random, id))).toEqual(Array.from({length: 10}, () => id))
    }
    expect(readEyeArrival('http://localhost/?eye_arrival=surface')).toBe('')
    expect(readEyeArrival('http://localhost/')).toBe('')
  })
  test('go to one gaze after the other, one as its eye pops in and the next as it vanishes', () => {
    const random = eyeArrivalRandom(environmentSeed)
    const visuals = new GazeVisuals
    const step = 1 / 30
    const rolled: Array<Array<EyeArrivalId>> = []
    try {
      for (let index = 0; index < 12; index++) {
        // A work that leaves its wall before its eye pops in takes none, and one that does before its eye vanishes only the first.
        const early = new Gaze(visuals, work, index, 0)
        early.update(step, viewer, true)
        expect(early.moments).toEqual([])
        const interrupted = new Gaze(visuals, work, index)
        interrupted.update(step, viewer, true)
        expect(passagesOf(interrupted.moments)).toEqual([['appear', rollEyeArrival(random, forcedEyeArrival)]])
        const gaze = new Gaze(visuals, work, index)
        const told: Array<GazeMoment> = []
        const ids = [rollEyeArrival(random, forcedEyeArrival), rollEyeArrival(random, forcedEyeArrival)]
        rolled.push(ids)
        for (let seconds = 0; !gaze.gone; seconds += step) {
          expect(seconds).toBeLessThan(60)
          gaze.update(step, viewer, false)
          told.push(...gaze.moments)
        }
        expect(passagesOf(told)).toEqual([['appear', ids[0]], ['leave', ids[1]]])
      }
      // Rolled on its own, either is mostly another than the other.
      expect(rolled.some(([came, left]) => came !== left)).toBe(!forcedEyeArrival)
    } finally {
      visuals.dispose()
    }
  })
  test('find everything any of them moves in the visuals of every gaze, drawn once behind the loading screen, showing nothing', () => {
    const visuals = new GazeVisuals
    try {
      const {cut, droplets, eye, root, surface} = visuals
      expect(eye.material.maskNode).toBeTruthy()
      expect(cut.uniforms.cutting.value).toBe(0)
      for (const part of [surface, droplets]) {
        expect(root.children).toContain(part)
        expect(part.visible).toBe(true)
        expect(part.scale.x).toBe(0)
      }
    } finally {
      visuals.dispose()
    }
  })
})
describe('eye arrivals', () => {
  for (const id of eyeArrivalIds) {
    test(`${id} pops the eye in from nothing and ends as the gaze has it, wherever it floats, the painting still again`, () => {
      for (const home of Object.values(homes)) {
        const {frames, rest} = run(id, 'appear', home)
        // Nothing of it shows, wholly behind the image.
        expect(frames[0].scale.x === 0 || frames[0].position.z < work.imageDepth - ball * 1.15).toBe(true)
        expect(frames[0].stir).toBeLessThan(0.05)
        // The painting really moves in between.
        expect(Math.max(...frames.map(({stir}) => stir))).toBeGreaterThan(0.3)
        const last = frames.at(-1)!
        expect(last.position.distanceTo(home) / ball).toBeLessThan(0.05)
        expect(last.quaternion.angleTo(rest)).toBeLessThan(0.03)
        expect(last.scale.x / ball).toBeCloseTo(1, 1)
        expect(last.scale.z / ball).toBeCloseTo(1, 1)
        expect(last.stir).toBeLessThan(0.02)
      }
    })
    test(`${id} has the eye vanish from where the gaze has it and ends as nothing, wherever it floats, the painting still again`, () => {
      for (const home of Object.values(homes)) {
        const {frames, rest} = run(id, 'vanish', home)
        const [first] = frames
        expect(first.position.distanceTo(home) / ball).toBeLessThan(0.05)
        expect(first.quaternion.angleTo(rest)).toBeLessThan(0.05)
        expect(first.scale.x / ball).toBeCloseTo(1, 1)
        expect(first.stir).toBeLessThan(0.02)
        const last = frames.at(-1)!
        expect(last.scale.x).toBe(0)
        expect(last.stir).toBeLessThan(0.03)
      }
    })
    test(`${id} moves the eye without a jump while it shows, and clear of the frame`, () => {
      for (const home of Object.values(homes)) {
        for (const way of ['appear', 'vanish'] as const) {
          const {frames} = run(id, way, home)
          for (const [index, {position, scale}] of frames.entries()) {
            if (!scale.x) {
              continue
            }
            // Its ball reaches no more than a seventh of its radius into any rail.
            const radius = Math.max(scale.x, scale.z)
            for (const box of rails) {
              expect(box.distanceToPoint(position)).toBeGreaterThan(radius - ball * 0.15)
            }
            const [before, earlier] = [frames.at(index - 1)!, frames.at(index - 2)!]
            if (index < 2 || !before.scale.x || !earlier.scale.x) {
              continue
            }
            expect(position.distanceTo(before.position) / ball).toBeLessThan(0.9)
            // How far it strays off the way it was going, in radii within a 120th of a second.
            expect(before.position.clone().multiplyScalar(2).sub(earlier.position).distanceTo(position) / ball).toBeLessThan(0.36)
            expect(scale.x / before.scale.x).toBeWithin(0.75, 1.4)
          }
        }
      }
    })
    test(`${id} leaves the eye and the painting alone once it popped in, and shows nothing once it vanished`, () => {
      const arrival = arrivalOf(id)
      const visuals = new GazeVisuals
      try {
        const {eye, surface} = visuals
        const stage = new ArrivalStage(visuals, work)
        for (const way of ['comeOut', 'goBack'] as const) {
          eye.position.copy(homes.corner)
          eye.scale.setScalar(ball)
          arrival[way](stage, ball, 0.5)
          expect(surface.visible).toBe(true)
          eye.position.copy(homes.corner)
          eye.scale.setScalar(ball)
          arrival[way](stage, ball, 1)
          expect(surface.visible).toBe(false)
          expect(visuals.droplets.visible).toBe(false)
          expect(visuals.cut.uniforms.cutting.value).toBe(0)
          expect(eye.position).toEqual(homes.corner)
          expect(eye.scale.x).toBe(way === 'comeOut' ? ball : 0)
        }
      } finally {
        visuals.dispose()
      }
    })
  }
})
describe('eye arrival voices', () => {
  test('are soft enough, each a sound of its own', () => {
    for (const id of eyeArrivalIds) {
      const sound = eyeArrivalVoices[id]
      for (const [voices, within, anchor] of [[sound.appear(), 1.6, sound.breach], [sound.leave(), 1.3, sound.plunge]] as const) {
        const ends = voices.map(voice => (voice.delay ?? 0) + voice.duration)
        expect(Math.min(...voices.map(voice => voice.delay ?? 0))).toBe(0)
        expect(Math.max(...ends)).toBeLessThanOrEqual(within)
        expect(anchor).toBeLessThan(Math.max(...ends))
        for (const voice of voices) {
          expect(voice.volume).toBeGreaterThan(0)
          expect(voice.volume).toBeLessThan(voice.kind === 'oscillator' ? 0.1 : 0.3)
          expect(voice.attack ?? 0.003).toBeLessThan(voice.duration)
          for (const pitch of [voice.filter?.frequency, voice.filter?.endFrequency, ...voice.kind === 'oscillator' ? [voice.frequency, voice.endFrequency] : []]) {
            if (pitch !== undefined) {
              expect(pitch).toBeWithin(20, 18_000)
            }
          }
        }
      }
    }
    const recipes = new Set(eyeArrivalIds.flatMap(id => [JSON.stringify(eyeArrivalVoices[id].appear()), JSON.stringify(eyeArrivalVoices[id].leave())]))
    expect(recipes.size).toBe(eyeArrivalIds.length * 2)
  })
  test('break out right as the eye does and go under right as the painting has swallowed it, begun no sooner than the eye begins to move', () => {
    for (const id of eyeArrivalIds) {
      const arrival = arrivalOf(id)
      const sound = eyeArrivalVoices[id]
      const voicing = arrivalVoicing(arrival)
      // The game’s gaze sounds as the arrival it is told.
      expect(gazeVoices.appear(arrival)).toEqual(voicing.appear())
      expect(gazeVoices.leave(arrival)).toEqual(voicing.leave())
      for (const [voices, own, at, anchor] of [[voicing.appear(), sound.appear(), arrival.breach, sound.breach], [voicing.leave(), sound.leave(), arrival.plunge, sound.plunge]] as const) {
        const begun = Math.min(...voices.map(voice => voice.delay ?? 0))
        expect(begun).toBeGreaterThanOrEqual(0)
        expect(begun + anchor).toBeCloseTo(at)
        // As long as it is by itself, however long the eye takes.
        expect(voices.map(voice => voice.duration)).toEqual(own.map(voice => voice.duration))
      }
      expect(arrival.breach).toBeLessThan(arrival.appear)
      expect(arrival.plunge).toBeLessThan(arrival.vanish)
    }
  })
})
