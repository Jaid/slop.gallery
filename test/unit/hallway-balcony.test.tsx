import type {Vec3} from '../../src/lib/gallery/types.ts'

import {afterAll, beforeAll, describe, expect, test} from 'bun:test'

import {Ray} from '@dimforge/rapier3d-compat'
import {Texture} from 'three/webgpu'

import WallSurface from '../../src/components/Scene/WallSurface.tsx'
import {antechamberLanding, antechamberStairs, stairHalls} from '../../src/lib/gallery/antechamber.ts'
import {hallway, hallwayStairs} from '../../src/lib/gallery/hallway.ts'
import lobby from '../../src/lib/gallery/lobby.ts'
import {lobbyBalcony} from '../../src/lib/gallery/lobbyBalcony.ts'
import {lobbyShoulder} from '../../src/lib/gallery/lobbyVault.ts'
import {minimapRooms} from '../../src/lib/gallery/minimap.ts'
import {portals, roomsAt} from '../../src/lib/gallery/roomVisibility.ts'
import {slotArea} from '../../src/lib/placement/portraitSlots.ts'
import HallwayRoom from '../../src/rooms/hallway/components/HallwayRoom/index.tsx'
import Balcony from '../../src/rooms/lobby/components/LobbyRoom/Balcony.tsx'
import slopGallery from '../../src/worlds/gallery/index.ts'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const y = lobbyBalcony.floorY
const entry = lobbyBalcony.entrance.x
const eye = y + 1.6
const room = slopGallery.room('lobby')
describe('the route above the Antechamber', () => {
  test('the Hallway is separately reachable and shares the existing upper minimap with both rooms', () => {
    const hall = slopGallery.room('hallway')
    const start = slopGallery.start('?room=hallway')
    expect(start.pose.position).toEqual(hall.spawn.position)
    expect(start.flying).toBe(false)
    expect(slopGallery.roomAt(start.pose.position)?.id).toBe('hallway')
    expect(slopGallery.reachOf('?room=hallway&world_reach=neighbors').rooms).toEqual(['lobby', 'vesper', 'antechamber', 'hallway', 'forge', 'oculus'])
    expect(slopGallery.isLowerFloor(hall, hall.spawn.position)).toBe(false)
    expect(slopGallery.isLowerFloor(room, room.spawns().find(spawn => spawn.id === 'lobby-balcony')!.position)).toBe(false)
    expect(minimapRooms.find(part => part.id === 'hallway')?.lower).toBe(false)
    expect(portals.some(({rooms}) => rooms.includes('hallway') && rooms.includes('lobby'))).toBe(true)
    expect(portals.some(({rooms}) => rooms.includes('hallway') && rooms.includes('antechamber'))).toBe(true)
  })
  test('one set of treads joins the next at the landing and the Hallway has its own floor over the lunar hall', () => {
    expect(hallwayStairs.end[1]).toBe(antechamberStairs.start[1])
    expect(hallwayStairs.start[1]).toBe(y)
    for (const {position: [x, , z], top} of hallwayStairs.blocks) {
      const point: Vec3 = [x, top + 1.6, z]
      expect(slopGallery.contains(point)).toBe(true)
      expect(slopGallery.floorHeight(point)).toBeCloseTo(top, 8)
      expect(roomsAt(point)).toEqual(['hallway'])
    }
    const [x, z] = stairHalls.east.center
    expect(slopGallery.floorHeight([x, 1.6, z])).toBe(0)
    expect(slopGallery.roomAt([x, 1.6, z])?.id).toBe('antechamber')
    expect(slopGallery.floorHeight([x, eye, z])).toBe(y)
    expect(slopGallery.roomAt([x, eye, z])?.id).toBe('hallway')
    expect(roomsAt([x, eye, z])).toEqual(['hallway'])
  })
  test('balcony floors sit over the lower Lobby, not over its central well', () => {
    expect(slopGallery.floorHeight([6.7, eye, -12])).toBe(y)
    expect(slopGallery.floorHeight([6.7, 1.6, -12])).toBe(0)
    expect(slopGallery.floorHeight([0, eye, -12])).toBe(0)
    expect(slopGallery.floorHeight([0, eye, lobby.northZ + 0.3])).toBe(y)
    expect(roomsAt([0, eye, lobby.northZ + 0.3])).toEqual(['lobby'])
  })
  test('each flat bay accepts a small work and its label at a real, reachable hanging spot', () => {
    expect(slopGallery.portraitArea('lobby-north', 'lobby')).toBe(room.portraitArea)
    const lobbySlots = room.slots()
    const upperSlots = lobbySlots.filter(slot => slot.wallId.startsWith('lobby-upper_'))
    expect(upperSlots.length).toBeGreaterThanOrEqual(10)
    for (const slot of upperSlots) {
      const wall = slopGallery.wall(slot.wallId)!
      expect(wall.curveRadius).toBeUndefined()
      const importArea = slopGallery.portraitArea(wall.id, 'lobby')
      expect(importArea).toBe(7500)
      expect(slotArea(slot)).toBeCloseTo(importArea, -1)
      expect(slot.priority).toBeLessThan(0)
      const [x, height, z] = slot.position
      const side = Math.sign(x)
      expect(slopGallery.floorHeight([x - 1.4 * side, height, z])).toBe(y)
      const placement = slopGallery.placement.findPlacement([x - 1.4 * side, height, z], [side, 0, 0], slot.width, slot.height, [])
      expect(placement).toMatchObject({
        wallId: slot.wallId,
        valid: true,
        placard: 'below',
      })
      expect(placement?.position[0]).toBeCloseTo(x, 8)
      expect(placement?.position[1]).toBeCloseTo(height, 8)
      expect(placement?.position[2]).toBeCloseTo(z, 8)
    }
  })
})
describe('the built passage and balcony colliders', () => {
  const stone = new Texture
  let mounted: Awaited<ReturnType<typeof mountPhysics>>
  beforeAll(async () => {
    const walls = slopGallery.walls.filter(wall => wall.room === 'hallway' || wall.id.startsWith('lobby-upper_'))
    mounted = await mountPhysics(<>
      <HallwayRoom stone={stone} />
      <group position={room.origin}><Balcony /></group>
      {walls.map(wall => <WallSurface key={wall.id} wall={wall} />)}
    </>)
    mounted.physics.step(1 / 60)
  })
  afterAll(async () => {
    await mounted[Symbol.asyncDispose]()
    stone.dispose()
  })
  const cast = ([x, originY, z]: Vec3, [dx, dy, dz]: Vec3, length = 5) => mounted.physics.world.castRay(new Ray({
    x,
    y: originY,
    z,
  }, {
    x: dx,
    y: dy,
    z: dz,
  }), length, true)?.timeOfImpact
  const down: Vec3 = [0, -1, 0]
  test('the landing and every new tread have a floor and clear headroom', () => {
    const probes = [...hallwayStairs.blocks.map(({position: [x, , z], top}) => [x, top + 1.6, z] satisfies Vec3), [antechamberLanding.center[0], antechamberLanding.floorY + 1.6, antechamberLanding.center[1]] satisfies Vec3]
    for (const p of probes) {
      expect(cast(p, down)).toBeCloseTo(1.6, 5)
      const roof = cast(p, [0, 1, 0])
      expect(roof).toBeDefined()
      expect(roof!).toBeGreaterThan(1.6)
      expect(roof!).toBeLessThan(hallway.height - 1.6)
    }
  })
  test('there is no invisible wall in the upper arch and no drop or raised sill across the join', () => {
    for (const dx of [-0.8, 0, 0.8]) {
      const x = entry + dx
      expect(cast([x, eye, lobby.southZ + 0.8], [0, 0, -1], 2)).toBeUndefined()
      expect(cast([x, eye, lobby.southZ - 0.8], [0, 0, 1], 2)).toBeUndefined()
      for (const dz of [-0.25, -0.02, 0, 0.02, 0.25]) {
        expect(cast([x, eye, lobby.southZ + dz], down)).toBeCloseTo(1.6, 5)
      }
    }
    expect(cast([entry - 1.37, eye, lobby.southZ - 0.5], [0, 0, 1], 1)).toBeDefined()
    expect(cast([entry, lobbyShoulder.innerY - 0.1, lobby.southZ - 0.5], [0, 0, 1], 1)).toBeDefined()
  })
  test('the thin deck and guard wrap the well and leave the middle open', () => {
    for (const z of [-31.6, -28, -12, 0, 7.6]) {
      for (const x of [-7.3, 7.3]) {
        expect(cast([x, eye, z], down, 2)).toBeCloseTo(1.6, 5)
      }
    }
    expect(cast([0, eye, -31.6], down, 2)).toBeCloseTo(1.6, 5)
    expect(cast([0, eye, -12], down, 2)).toBeUndefined()
    expect(cast([6.3, y + 0.6, -12], [-1, 0, 0], 2)).toBeDefined()
    expect(cast([0, y + 0.6, -30.4], [0, 0, 1], 2)).toBeDefined()
    expect(cast([0, y + lobbyBalcony.guardHeight + 0.1, -30.4], [0, 0, 1], 2)).toBeUndefined()
  })
})
