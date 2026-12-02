import type {Vec3} from '../../src/lib/gallery/types.ts'

import {expect, test} from 'bun:test'

import {Texture} from 'three/webgpu'

import WallSurface from '../../src/components/Scene/WallSurface.tsx'
import {antechamberStairs} from '../../src/lib/gallery/antechamber.ts'
import {hallwayLandings, hallwayStairs} from '../../src/lib/gallery/hallway.ts'
import lobby from '../../src/lib/gallery/lobby.ts'
import {lobbyBalcony, lobbyBalconyDeck, lobbyBalconyGuard} from '../../src/lib/gallery/lobbyBalcony.ts'
import {minimapRooms} from '../../src/lib/gallery/minimap.ts'
import {roomsAt} from '../../src/lib/gallery/roomVisibility.ts'
import {placementIssue, wallCoordinates, wallPosition} from '../../src/lib/placement/wallGeometry.ts'
import HallwayRoom from '../../src/rooms/hallway/components/HallwayRoom/index.tsx'
import Balcony from '../../src/rooms/lobby/components/LobbyRoom/Balcony.tsx'
import slopGallery from '../../src/worlds/gallery/index.ts'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const {entryX, floorY, thickness} = lobbyBalcony
const hallway = slopGallery.room('hallway')
test('the same Lobby floor plan holds the balcony and Hallway without claiming the Solar hall below it', () => {
  const below: Vec3 = [entryX, 1.6, hallwayLandings.approach.center[1]]
  const above: Vec3 = [below[0], floorY + 1.6, below[2]]
  expect(slopGallery.roomAt(below)?.id).toBe('antechamber')
  expect(roomsAt(below)).toEqual(['antechamber'])
  expect(slopGallery.roomAt(above)?.id).toBe('hallway')
  expect(roomsAt(above)).toEqual(['hallway'])
  expect(slopGallery.floorHeight(below)).toBe(0)
  expect(slopGallery.floorHeight(above)).toBeCloseTo(floorY, 8)
  expect(minimapRooms.filter(({id}) => id === 'hallway').map(({lower}) => lower)).toEqual([false])
  expect(slopGallery.isLowerFloor(hallway, above)).toBe(false)
  expect(slopGallery.neighbors('hallway')).toEqual(['lobby', 'antechamber'])
  expect(slopGallery.neighbors('lobby')).toContain('hallway')
  expect(slopGallery.neighbors('lobby')).not.toContain('moonfall')
  for (const {center: [x, z]} of lobbyBalconyDeck) {
    expect(slopGallery.floorHeight([x, floorY + 1.6, z])).toBeCloseTo(floorY, 8)
    expect(slopGallery.floorHeight([x, 1.6, z])).toBe(0)
    expect(slopGallery.roomAt([x, floorY + 1.6, z])?.id).toBe('lobby')
  }
  expect(slopGallery.floorHeight([0, floorY + 1.6, 3])).toBe(0)
})
test('small portrait slots hang flush on both flat display walls, with room for their frames and placards', () => {
  const slots = slopGallery.portraitSlots().filter(slot => /^lobby-upper_(?:east|west)_/u.test(slot.id))
  expect(slots).toHaveLength(18)
  for (const slot of slots) {
    const wall = slopGallery.wall(slot.wallId)!
    expect(wall.curveRadius).toBeUndefined()
    expect(slot.width).toBeLessThan(1)
    expect(slot.height).toBeLessThan(1)
    expect(slot.position[1] - floorY).toBeGreaterThan(1.2)
    expect(placementIssue(wall, slot.position, slot.width, slot.height, [])).toBe('')
    const u = wallCoordinates(wall, slot.position)
    for (const [axis, coordinate] of wallPosition(wall, u, slot.position[1]).entries()) {
      expect(slot.position[axis]).toBeCloseTo(coordinate, 8)
    }
  }
})
test('the mounted return stairs, landings, both door halves and the balcony have continuous traversable collision', async () => {
  const stone = new Texture
  const throat = ['lobby-upper_south', 'hallway-lobby'].map(id => slopGallery.wall(id)!)
  try {
    await using mounted = await mountPhysics(<>
      <HallwayRoom stone={stone} />
      <Balcony />
      {throat.map(wall => <WallSurface key={wall.id} wall={wall} />)}
    </>)
    const {world, rapier} = mounted.physics
    mounted.physics.step(1 / 60)
    const ray = ([x, y, z]: Vec3, [dx, dy, dz]: Vec3, reach: number) => world.castRay(new rapier.Ray({
      x,
      y,
      z,
    }, {
      x: dx,
      y: dy,
      z: dz,
    }), reach, true)?.timeOfImpact
    const downward = (position: Vec3) => ray(position, [0, -1, 0], 2)
    const checkFloor = (x: number, y: number, z: number) => expect(downward([x, y + 1.6, z])).toBeCloseTo(1.6, 5)
    for (const {position: [x, , z], top} of hallwayStairs.blocks) {
      checkFloor(x, top, z)
      expect(slopGallery.floorHeight([x, top + 1.6, z])).toBeCloseTo(top, 8)
      expect(slopGallery.roomAt([x, top + 1.6, z])?.id).toBe('hallway')
    }
    for (const {center: [x, z], floorY: y} of Object.values(hallwayLandings)) {
      checkFloor(x, y, z)
    }
    expect(hallwayStairs.end[1]).toBe(antechamberStairs.start[1])
    for (const z of [lobby.northZ + 0.12, lobbyBalcony.northReturn - 0.025, lobbyBalcony.northReturn + 0.025, lobby.southZ - 0.02, lobby.southZ + 0.02]) {
      checkFloor(entryX, floorY, z)
    }
    expect(downward([0, floorY + 0.6, 0])).toBeUndefined()
    expect(ray([0, floorY - thickness - 1, lobby.northZ + 1.4], [0, 1, 0], 2)).toBeCloseTo(1, 5)
    // The cased portal has no invisible lunette or wall at standing height.
    for (const direction of [-1, 1]) {
      expect(ray([entryX, floorY + 1.6, lobby.southZ - direction * 0.4], [0, 0, direction], 0.8)).toBeUndefined()
      expect(ray([entryX + lobbyBalcony.doorWidth / 2 + 0.04, floorY + 1.6, lobby.southZ - direction * 0.4], [0, 0, direction], 0.8)).toBeDefined()
    }
    // The entire open well is guarded, including the return above the closed entrance.
    const [[west], [, north], [east]] = lobbyBalconyGuard
    for (const [origin, direction] of [
      [[west - 0.3, floorY + 0.9, -12], [1, 0, 0]],
      [[east + 0.3, floorY + 0.9, -12], [-1, 0, 0]],
      [[0, floorY + 0.9, north - 0.3], [0, 0, 1]],
    ] satisfies Array<[Vec3, Vec3]>) {
      expect(ray(origin, direction, 0.7)).toBeCloseTo(0.3 - 0.055 / 2, 5)
    }
  } finally {
    stone.dispose()
  }
})
