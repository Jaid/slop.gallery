import type {Box3, BufferGeometry} from 'three/webgpu'

import {afterAll, beforeAll, describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {MeshBVH} from 'three-mesh-bvh'
import {DoubleSide, Ray, Vector3} from 'three/webgpu'

import {salonSculptureSocket} from '../../src/lib/gallery/salon.ts'
import CinematicHalfTheYear from '../../src/sculptures/half-the-year/cinematic/Mesh.ts'
import HalfTheYear from '../../src/sculptures/half-the-year/Mesh.ts'
import {createSculpture} from '../../src/sculptures/index.ts'
import CinematicLastWatch from '../../src/sculptures/last-watch/cinematic/Mesh.ts'
import LastWatch from '../../src/sculptures/last-watch/Mesh.ts'
import CinematicTheTwelfthHour from '../../src/sculptures/the-twelfth-hour/cinematic/Mesh.ts'
import TheTwelfthHour from '../../src/sculptures/the-twelfth-hour/Mesh.ts'
import CinematicThousandth from '../../src/sculptures/thousandth/cinematic/Mesh.ts'
import Thousandth from '../../src/sculptures/thousandth/Mesh.ts'
import CinematicUpwelling from '../../src/sculptures/upwelling/cinematic/Mesh.ts'
import Upwelling from '../../src/sculptures/upwelling/Mesh.ts'
import {collapsedTriangles, joinedStone} from './fixtures/geometry.ts'

const works = [
  ['upwelling', Upwelling, CinematicUpwelling],
  ['last-watch', LastWatch, CinematicLastWatch],
  ['half-the-year', HalfTheYear, CinematicHalfTheYear],
  ['thousandth', Thousandth, CinematicThousandth],
  ['the-twelfth-hour', TheTwelfthHour, CinematicTheTwelfthHour],
] as const
/** whether every edge is passed as often in one direction as in the other */
const isClosed = (stone: BufferGeometry) => {
  const positions = stone.getAttribute('position')
  const spots = new Map<string, number>
  // Vertices parted along a sharp edge are still at the same spot.
  const spotOf = Array.from({length: positions.count}, (_, i) => spots.getOrInsert([positions.getX(i), positions.getY(i), positions.getZ(i)].join(), i))
  const edges = new Map<number, number>
  const {array} = stone.index!
  for (let i = 0; i < array.length; i++) {
    const from = spotOf[array[i]]
    const to = spotOf[array[i % 3 === 2 ? i - 2 : i + 1]]
    const edge = Math.min(from, to) * positions.count + Math.max(from, to)
    edges.set(edge, (edges.get(edge) ?? 0) + Math.sign(to - from))
  }
  return edges.values().every(balance => balance === 0)
}
const expectOnSocket = ({min, max}: Box3) => {
  const [width, , depth] = salonSculptureSocket.size
  expect(min.y).toBeCloseTo(0, 6)
  expect(Math.max(-min.x, max.x)).toBeLessThan(width / 2)
  expect(Math.max(-min.z, max.z)).toBeLessThan(depth / 2)
}
const budget = 32_768
const maximumHulls = 512
beforeAll(() => RAPIER.init())
describe.each(works)('%s', (id, Mesh, CinematicMesh) => {
  const entry = createSculpture(id)
  const stone = Mesh.build()
  const drawn = stone.drawRange.count
  stone.computeBoundingBox()
  const bounds = stone.boundingBox!
  /** rays from evenly spread spots around the sculpture, each aimed at another spot within its bounds */
  const looks = function *(count: number) {
    const center = bounds.getCenter(new Vector3)
    const size = bounds.getSize(new Vector3)
    for (let i = 0; i < count; i++) {
      const y = 1 - 2 * (i + 0.5) / count
      const angle = i * 2.399963
      const origin = new Vector3(Math.cos(angle) * Math.sqrt(1 - y ** 2), y, Math.sin(angle) * Math.sqrt(1 - y ** 2))
      origin.multiplyScalar(size.length()).add(center)
      const target = new Vector3(i * 0.7549 % 1, i * 0.5698 % 1, i * 0.4302 % 1)
      yield new Ray(origin, target.multiply(size).add(bounds.min).sub(origin).normalize())
    }
  }
  afterAll(() => {
    stone.dispose()
  })
  test('consists of closed forms, stands within the socket and weighs what its catalog entry says', () => {
    expectOnSocket(bounds)
    for (const [axis, length] of bounds.getSize(new Vector3).toArray().entries()) {
      expect(length).toBeCloseTo(entry.size[axis], 2)
    }
    expect(isClosed(stone)).toBe(true)
    expect(collapsedTriangles(stone)).toBe(0)
    expect(Math.abs(joinedStone(stone).volume * 2500 - entry.mass)).toBeLessThan(entry.mass * 0.01)
  })
  test('draws within the budget of a Salon sculpture and only leaves out faces that never show', () => {
    expect(drawn / 3).toBeLessThanOrEqual(budget)
    expect(drawn).toBeLessThan(stone.index!.count)
    const whole = stone.clone()
    whole.setDrawRange(0, Infinity)
    const bvh = new MeshBVH(whole, {indirect: true})
    let hits = 0
    for (const ray of looks(8000)) {
      const hit = bvh.raycastFirst(ray, DoubleSide)
      if (!hit) {
        continue
      }
      hits++
      expect(hit.faceIndex!).toBeLessThan(drawn / 3)
      // The first face in sight is always seen from outside.
      expect(hit.face!.normal.dot(ray.direction)).toBeLessThan(0)
    }
    expect(hits).toBeGreaterThan(1000)
    whole.dispose()
  })
  test('stands still by itself and is hit where its stone shows, not in the air beside it', () => {
    const world = new RAPIER.World(new RAPIER.Vector3(0, -9.81, 0))
    try {
      const [width, height, depth] = salonSculptureSocket.size
      world.createCollider(RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2).setTranslation(0, -height / 2, 0))
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic())
      expect(stone.hulls.length).toBeLessThanOrEqual(maximumHulls)
      for (const {points, share} of stone.hulls) {
        // A panel of a hollow may hang in the air in front of it, where it bears nothing.
        expect(share).toBeGreaterThanOrEqual(0)
        world.createCollider(RAPIER.ColliderDesc.convexHull(points)!.setMass(entry.mass * share), body)
      }
      for (let i = 0; i < 240; i++) {
        world.step()
      }
      expect(Math.abs(body.mass() - entry.mass)).toBeLessThan(1)
      // Pieces that run into each other don’t both bear the stone they share.
      expect(joinedStone(stone).center.distanceTo(body.localCom() as Vector3)).toBeLessThan(0.06)
      const {x, y, z} = body.translation()
      expect(Math.hypot(x, y, z)).toBeLessThan(0.005)
      expect(Math.abs(body.rotation().w)).toBeCloseTo(1, 5)
      const bvh = new MeshBVH(stone, {indirect: true})
      const throws = 1000
      let faithful = 0
      for (const ray of looks(throws)) {
        const seen = bvh.raycastFirst(ray, DoubleSide)?.distance
        const felt = world.castRay(new RAPIER.Ray(ray.origin, ray.direction), 30, true, undefined, undefined, undefined, undefined, collider => collider.parent()?.handle === body.handle)?.timeOfImpact
        if (seen === undefined ? felt === undefined : felt !== undefined && Math.abs(felt - seen) < 0.1) {
          faithful++
        }
      }
      expect(faithful / throws).toBeGreaterThan(0.85)
    } finally {
      world.free()
    }
  })
  test('is smoother in Cinematic, but the same body', () => {
    const cinematic = CinematicMesh.build()
    try {
      expect(cinematic.drawRange.count).toBeGreaterThan(10 * drawn)
      expect(cinematic.drawRange.count / 3).toBeLessThanOrEqual(64 * budget)
      expect(isClosed(cinematic)).toBe(true)
      expect(cinematic.hulls).toEqual(stone.hulls)
      cinematic.computeBoundingBox()
      const {min, max} = cinematic.boundingBox!
      expectOnSocket(cinematic.boundingBox!)
      expect(max.distanceTo(bounds.max)).toBeLessThan(0.05)
      expect(min.distanceTo(bounds.min)).toBeLessThan(0.05)
      // Rounder forms hold slightly more stone than their coarse outlines.
      expect(Math.abs(joinedStone(cinematic).volume * 2500 - entry.mass)).toBeLessThan(entry.mass * 0.03)
    } finally {
      cinematic.dispose()
    }
  }, 60_000)
})
