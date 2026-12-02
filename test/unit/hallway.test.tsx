import type {Vec3} from 'math'

import {afterAll, beforeAll, expect, test} from 'bun:test'

import {Ray} from '@dimforge/rapier3d-compat'
import {MeshBasicMaterial, Texture} from 'three/webgpu'

import {antechamberLanding, stairHalls} from '../../src/lib/gallery/antechamber.ts'
import {balconyEdge, balconySlabs, hallwayFlight, hallwaySlabs, hallwaySoffit, hallwayX, upperFloorY} from '../../src/lib/gallery/hallway.ts'
import lobby from '../../src/lib/gallery/lobby.ts'
import {vaultBays} from '../../src/lib/gallery/lobbyVault.ts'
import HallwayRoom from '../../src/rooms/hallway/components/HallwayRoom/index.tsx'
import Balcony from '../../src/rooms/lobby/components/LobbyRoom/Balcony.tsx'
import gallery from '../../src/worlds/gallery/index.ts'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const stone = new Texture
const deck = new MeshBasicMaterial
let mounted: Awaited<ReturnType<typeof mountPhysics>>
beforeAll(async () => {
  mounted = await mountPhysics(<><HallwayRoom stone={stone} /><Balcony stone={deck} /></>)
  mounted.physics.step(1 / 60)
})
afterAll(async () => {
  await mounted[Symbol.asyncDispose]()
  deck.dispose()
  stone.dispose()
})
/** Distance to a physical floor or ceiling in the mounted rooms. */
const vertical = ([x, y, z]: Vec3, dy: number) => mounted.physics.world.castRay(new Ray({
  x,
  y,
  z,
}, {
  x: 0,
  y: dy,
  z: 0,
}), 10, true)?.timeOfImpact
const checkFloor = (x: number, floor: number, z: number, room: string) => {
  const eye: Vec3 = [x, floor + 1.6, z]
  expect(vertical(eye, -1)).toBeCloseTo(1.6, 5)
  expect(gallery.contains(eye)).toBe(true)
  expect(gallery.floorHeight(eye)).toBeCloseTo(floor, 6)
  expect(gallery.roomAt(eye)?.id).toBe(room)
  expect(gallery.isLowerFloor(gallery.roomAt(eye), eye)).toBe(false)
}
test('the second flight rises from the half landing to the Hallway, with continuous physical floors and headroom', () => {
  expect(hallwayFlight.end[1]).toBe(antechamberLanding.floorY)
  expect(hallwayFlight.end[2]).toBe(antechamberLanding.center[1])
  for (const {position: [x, , z], top} of hallwayFlight.blocks) {
    checkFloor(x, top, z, 'hallway')
    expect(vertical([x, top + 1.6, z], 1)).toBeGreaterThan(1.7)
  }
  for (const {center: [cx, cz], size: [width, depth]} of hallwaySlabs) {
    for (const t of [-0.48, 0, 0.48]) {
      const x = cx + t * width
      const z = cz + t * depth
      checkFloor(x, upperFloorY, z, 'hallway')
      expect(vertical([x, upperFloorY + 1.6, z], 1)).toBeCloseTo(hallwaySoffit - 1.6, 5)
    }
  }
})
test('the return crosses the lunar hall without taking its floor, and opens into the Lobby upstairs', () => {
  const z = stairHalls.east.center[1]
  const low: Vec3 = [hallwayX, 1.6, z]
  expect(gallery.floorHeight(low)).toBe(0)
  expect(gallery.roomAt(low)?.id).toBe('antechamber')
  checkFloor(hallwayX, upperFloorY, z, 'hallway')
  for (const delta of [0.01, -0.01]) {
    checkFloor(hallwayX, upperFloorY, lobby.southZ + delta, delta > 0 ? 'hallway' : 'lobby')
  }
})
test('both wings reach the entrance wall above a still-walkable ground floor and leave open air over the fountain', () => {
  for (const {center: [x, z]} of balconySlabs) {
    checkFloor(x, upperFloorY, z, 'lobby')
    expect(gallery.floorHeight([x, 1.6, z])).toBe(0)
  }
  for (const side of [-1, 1]) {
    checkFloor(side * hallwayX, upperFloorY, lobby.northZ + 0.4, 'lobby')
    const edge = (balconyEdge - 0.3) * side
    expect(vertical([edge, upperFloorY + 1.6, 0], -1)).toBeUndefined()
    expect(gallery.floorHeight([edge, upperFloorY + 1.6, 0])).toBe(0)
  }
})
test('a visitor standing on the balcony can hang a small work in each bay on its own upright wall', () => {
  const slots = gallery.room('lobby').slots().filter(slot => slot.wallId.startsWith('lobby-balcony_'))
  expect(slots).toHaveLength(2 * vaultBays().length)
  for (const {position: [x, y, z], width, height, wallId} of slots) {
    const from: Vec3 = [Math.sign(x) * hallwayX, y, z]
    expect(gallery.floorHeight(from)).toBe(upperFloorY)
    expect(gallery.placement.findPlacement(from, [Math.sign(x), 0, 0], width, height, [])).toMatchObject({
      wallId,
      valid: true,
    })
  }
})
