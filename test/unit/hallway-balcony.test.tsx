import type {Vec3} from '../../src/lib/gallery/types.ts'

import {afterAll, beforeAll, describe, expect, test} from 'bun:test'

import {Ray} from '@dimforge/rapier3d-compat'
import {MeshBasicMaterial, Texture} from 'three/webgpu'

import {antechamberStairs, stairHallHeight, stairHalls} from '../../src/lib/gallery/antechamber.ts'
import {hallwayFloors, hallwayOrigin, hallwayStairs} from '../../src/lib/gallery/hallway.ts'
import lobby from '../../src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '../../src/lib/gallery/lobbyBalcony.ts'
import {vaultBays} from '../../src/lib/gallery/lobbyVault.ts'
import {roomContaining} from '../../src/lib/gallery/roomVisibility.ts'
import HallwayRoom from '../../src/rooms/hallway/components/HallwayRoom/index.tsx'
import LobbyBalcony from '../../src/rooms/lobby/components/LobbyBalcony/index.tsx'
import gallery from '../../src/worlds/gallery/index.ts'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const [doorX, deckY, doorZ] = hallwayOrigin
const {cross, gallery: run, landing} = hallwayFloors
test('the second flight continues the half-landing’s grade and finishes on a level passage above, not inside, the lunar hall', () => {
  expect(hallwayStairs.end[1]).toBe(antechamberStairs.start[1])
  expect(hallwayStairs.rise).toBeCloseTo(antechamberStairs.rise, 9)
  expect(hallwayStairs.run).toBeCloseTo(antechamberStairs.run, 9)
  const [x, z] = stairHalls.east.center
  for (const [y, id, floor] of [[1.6, 'antechamber', 0], [deckY + 1.6, 'hallway', deckY]] as const) {
    const point: Vec3 = [x, y, z]
    expect(gallery.contains(point)).toBe(true)
    expect(gallery.roomAt(point)?.id).toBe(id)
    expect(roomContaining(point)).toBe(id)
    expect(gallery.floorHeight(point)).toBeCloseTo(floor, 9)
    expect(gallery.isLowerFloor(gallery.room(id), point)).toBe(false)
  }
  expect(deckY - run.thickness).toBeGreaterThan(stairHallHeight)
  expect(gallery.isLowerFloor(gallery.room('hallway'), [doorX, deckY + 0.05, doorZ + 0.01])).toBe(false)
})
test('the upper arch cuts both walls at the same place and opens directly onto the walk, above the downstairs doorway', () => {
  const inward = gallery.wall('lobby-upper_south')!
  const outward = gallery.wall('hallway-north')!
  const [front] = inward.holes!
  const [back] = outward.holes!
  expect(inward.center[1]).toBe(deckY)
  expect(outward.center).toEqual(hallwayOrigin)
  expect(inward.center[2]).toBe(doorZ)
  expect(-front.u).toBeCloseTo(doorX, 9)
  expect(back.u).toBe(0)
  expect([front.profile, front.width, front.height, front.rise]).toEqual([back.profile, back.width, back.height, back.rise])
  for (const sign of [-1, 1]) {
    const point: Vec3 = [doorX, deckY + 1.6, doorZ + sign * 0.01]
    expect(gallery.floorHeight(point)).toBeCloseTo(deckY, 9)
    expect(roomContaining(point)).toBe(sign > 0 ? 'hallway' : 'lobby')
    expect(gallery.wallDistance(point, [0, 0, -sign])).toBeGreaterThan(5)
  }
})
test('each side has a real, front-facing miniature slot in every upper bay, in reach from behind the guard', () => {
  const slots = gallery.room('lobby').slots().filter(slot => slot.wallId.startsWith('lobby-upper_'))
  expect(slots).toHaveLength(2 * vaultBays().length)
  for (const slot of slots) {
    const [x, y, z] = slot.position
    expect(slot.width * slot.height).toBeCloseTo(0.75, 2)
    const from: Vec3 = [Math.sign(x) * (lobbyBalcony.innerX + 0.6), y, z]
    expect(gallery.floorHeight(from)).toBeCloseTo(deckY, 9)
    expect(gallery.placement.findPlacement(from, [Math.sign(x), 0, 0], slot.width, slot.height, [])).toMatchObject({
      wallId: slot.wallId,
      valid: true,
      inReach: true,
    })
  }
})
describe('the Hallway and the balcony as mounted', () => {
  const texture = new Texture
  const material = new MeshBasicMaterial
  let mounted: Awaited<ReturnType<typeof mountPhysics>>
  beforeAll(async () => {
    mounted = await mountPhysics(<><HallwayRoom stone={texture} /><LobbyBalcony stone={material} /></>)
    mounted.physics.step(1 / 60)
  })
  afterAll(async () => {
    await mounted[Symbol.asyncDispose]()
    material.dispose()
    texture.dispose()
  })
  const ray = ([x, y, z]: Vec3, [dx, dy, dz]: Vec3, reach: number) => mounted.physics.world.castRay(new Ray({
    x,
    y,
    z,
  }, {
    x: dx,
    y: dy,
    z: dz,
  }), reach, true)?.timeOfImpact
  test('every tread and level run has its advertised floor height, a collider underfoot and a roof overhead', () => {
    const points: Array<Vec3> = [landing, cross, run].map(({center: [x, z], floorY}) => [x, floorY, z])
    points.push(...hallwayStairs.blocks.map(({position: [x, , z], top}): Vec3 => [x, top, z]))
    for (const [x, floor, z] of points) {
      const point: Vec3 = [x, floor + 1.6, z]
      expect(gallery.floorHeight(point)).toBeCloseTo(floor, 7)
      expect(roomContaining(point)).toBe('hallway')
      expect(ray(point, [0, -1, 0], 2)).toBeCloseTo(1.6, 5)
      expect(ray(point, [0, 1, 0], hallwayStairs.headroom)).toBeGreaterThan(1.6)
    }
  })
  test('the deck supports a visitor all the way to and across the north wall; under it the old floor and door remain usable', () => {
    for (const side of [-1, 1]) {
      for (let z = lobby.northZ + 0.2; z < lobby.southZ; z += 0.5) {
        expect(ray([side * doorX, deckY + 1.6, z], [0, -1, 0], 2)).toBeCloseTo(1.6, 5)
        expect(gallery.floorHeight([side * doorX, lobbyBalcony.soffitY - 0.001, z])).toBe(0)
      }
    }
    for (let x = -doorX; x <= doorX; x += 0.5) {
      const z = lobby.northZ + 0.7
      expect(ray([x, deckY + 1.6, z], [0, -1, 0], 2)).toBeCloseTo(1.6, 5)
      expect(gallery.floorHeight([x, 1.6, z])).toBe(0)
    }
    // No false mezzanine across the glass floor or the fountain.
    for (const z of [lobby.opening.center[1], gallery.room('lobby').center[1]]) {
      expect(ray([0, deckY + 1.6, z], [0, -1, 0], 3)).toBeUndefined()
      expect(gallery.floorHeight([0, deckY + 1.6, z])).toBe(0)
    }
  })
  test('a solid rail stops visitors on every exposed edge, but the air above it is clear', () => {
    for (const [x, z, direction] of [[doorX, -12, [-1, 0, 0]], [-doorX, -12, [1, 0, 0]], [0, lobby.northZ + 1.3, [0, 0, 1]]] satisfies Array<[number, number, Vec3]>) {
      expect(ray([x, deckY + 1.04, z], direction, 2)).toBeDefined()
      expect(ray([x, deckY + 1.6, z], direction, 2)).toBeUndefined()
    }
  })
})
