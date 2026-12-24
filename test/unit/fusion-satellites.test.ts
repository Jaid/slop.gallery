import type {Vec3} from '../../src/lib/gallery/types.ts'
import type {RapierRigidBody} from '@react-three/rapier'

import {afterEach, expect, test} from 'bun:test'

import {Group, Mesh, Vector3} from 'three/webgpu'

import Satellites from '../../src/components/FusionPortal/Satellites.ts'
import {resultScale} from '../../src/lib/gallery/fusion/climax.ts'
import {drawOrder} from '../../src/lib/gallery/fusion/drawOrder.ts'
import feel from '../../src/lib/gallery/fusion/feel.ts'
import Fusion from '../../src/lib/gallery/fusion/Fusion.ts'
import {portalFrame} from '../../src/lib/gallery/fusion/portalFrame.ts'
import {forgetResult, resultGrowth} from '../../src/lib/gallery/fusion/resultGrowth.ts'
import {fusionTiming} from '../../src/lib/gallery/fusion/timing.ts'
import portraitObjects from '../../src/lib/gallery/portraitObjects.ts'
import worldClock from '../../src/lib/worldClock.ts'

const work = {
  id: 'satellites-work',
  position: [2, 1.7, -3] as Vec3,
  rotation: 0.4,
  width: 1,
  height: 1,
}
const frame = portalFrame(work, {
  floor: 0,
  room: 4,
  sides: [3, 3],
})
/** the moment the result flips out, as the director would let it */
const emergedAt = fusionTiming.minimum + fusionTiming.climax
const {resultGrowth: growth, resultElasticness: elasticness, resultStartSize: startSize} = feel
afterEach(() => {
  portraitObjects.delete(work.id)
  forgetResult(work.id)
  Object.assign(feel, {
    resultGrowth: growth,
    resultElasticness: elasticness,
    resultStartSize: startSize,
  })
})
/** a fusion of the work with an orb */
const fuse = () => new Fusion({
  work,
  partner: {
    kind: 'item',
    id: 'prop-orb-spook',
    consumed: true,
  },
  looks: [{source: '/work.jxl'}],
  latches: ['charge', 'glass'],
  effects: [],
}, {frame})
/** the work’s rigid body object, hanging on its wall, and the group inside it, which the portal flies around */
const hang = () => {
  const holder = new Group
  const group = new Group
  holder.position.set(...work.position)
  holder.add(group)
  portraitObjects.set(work.id, {
    body: {} as RapierRigidBody,
    group,
  })
  return {
    group,
    holder,
  }
}
test('a work draws after the copy of the room and ahead of the lens for as long as the portal holds it', () => {
  const fusion = fuse()
  const {group} = hang()
  const [image, paint] = [new Mesh, new Mesh]
  paint.renderOrder = drawOrder.marks
  group.add(image, paint)
  const satellites = new Satellites(fusion)
  const orders = () => [group, image, paint].map(({renderOrder}) => renderOrder)
  const at = (elapsed: number) => {
    satellites.update(elapsed)
    satellites.layer(undefined, new Vector3(...frame.center), frame.radius)
    return orders()
  }
  // What has an order of its own keeps it, and a group’s would come before that of everything outside it.
  expect(at(fusionTiming.intro + 1)).toEqual([0, drawOrder.solid, drawOrder.marks])
  satellites.dispose()
  expect(orders()).toEqual([0, 0, drawOrder.marks])
  fusion.abort()
})
test('the result flips out as big as the feel has it on the frame its body left the wall, after which its portrait grows it as the feel has it on every frame, on beyond the portal closing', () => {
  const fusion = fuse()
  const {group, holder} = hang()
  const satellites = new Satellites(fusion)
  feel.resultStartSize = 0.25
  feel.resultGrowth = 4
  satellites.update(fusionTiming.intro + 1)
  fusion.outcome = {
    kind: 'success',
    at: fusionTiming.minimum,
  }
  fusion.emergedAt = emergedAt
  // The director has committed the result, but its body still hangs on the wall until the physics has moved it to the portal.
  satellites.update(emergedAt)
  expect(group.scale.x).toBeLessThan(0.01)
  expect(resultGrowth(work.id)).toBeUndefined()
  holder.position.set(...frame.center)
  const thaw = worldClock.freeze()
  try {
    const flipped = worldClock.now()
    satellites.update(emergedAt + 1 / 60)
    expect(group.scale.x).toBeCloseTo(0.25, 12)
    expect(group.position.length()).toBe(0)
    expect(resultGrowth(work.id, flipped)).toBeCloseTo(0.25, 12)
    expect(resultGrowth(work.id, flipped + 300)).toBeCloseTo(resultScale(0.3), 12)
    // The fusion editor turns the feel’s knobs while the result grows.
    feel.resultGrowth = 0.6
    feel.resultElasticness = 0.5
    expect(resultGrowth(work.id, flipped + 300)).toBeCloseTo(resultScale(0.3), 12)
    expect(resultGrowth(work.id, flipped + 300)).toBeGreaterThan(1)
    expect(resultGrowth(work.id, flipped + 600)).toBeCloseTo(1, 12)
    // The portal leaves the growing to the result’s portrait, also as it closes.
    group.scale.setScalar(0.5)
    satellites.update(emergedAt + 0.5)
    expect(group.scale.x).toBe(0.5)
    satellites.dispose()
    expect(group.scale.x).toBe(0.5)
    expect(resultGrowth(work.id, flipped + 300)).toBeCloseTo(resultScale(0.3), 12)
  } finally {
    thaw()
  }
  forgetResult(work.id)
  expect(resultGrowth(work.id)).toBeUndefined()
  fusion.abort()
})
