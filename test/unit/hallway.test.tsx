import type {Vec3} from '../../src/lib/gallery/types.ts'

import {afterAll, beforeAll, describe, expect, test} from 'bun:test'

import RAPIER, {Ray} from '@dimforge/rapier3d-compat'
import EgoMotor from 'ego-player/motor'
import {Euler, Quaternion, Texture, Vector3} from 'three/webgpu'

import {antechamberStairBlocks, antechamberStairs, stairHallHeight, stairHalls, upperFloorY} from '../../src/lib/gallery/antechamber.ts'
import {createArchitectureGeometry} from '../../src/lib/gallery/architecture.ts'
import {floorThickness} from '../../src/lib/gallery/floors.ts'
import {hallwayFloors, hallwayLanding, hallwayLandingSlab, hallwayStairs, hallwayUpper, hallwayUpperSlab} from '../../src/lib/gallery/hallway.ts'
import lobby from '../../src/lib/gallery/lobby.ts'
import lobbyBalcony from '../../src/lib/gallery/lobbyBalcony.ts'
import lowerGallery from '../../src/lib/gallery/lowerGallery.ts'
import {ceilingMirrorY} from '../../src/lib/gallery/moonfall/config.ts'
import {stairHeadroom} from '../../src/lib/gallery/stairs/StairFlight.ts'
import {weldedSurfaceSkin} from '../../src/lib/physics/weldedSurface.ts'
import HallwayRoom from '../../src/rooms/hallway/components/HallwayRoom/index.tsx'
import activations, {enabledRooms} from '../../src/worlds/gallery/activations.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'
import walls, {floorHeight, insideGallery, roomAt} from './fixtures/gallery.ts'
import {mountPhysics} from './helpers/inertPhysics.tsx'

await RAPIER.init()
const solarHall = stairHalls.west
const stone = new Texture
let mounted: Awaited<ReturnType<typeof mountPhysics>>
beforeAll(async () => {
  mounted = await mountPhysics(<HallwayRoom stone={stone} />)
  mounted.physics.step(1 / 60)
})
afterAll(async () => {
  await mounted[Symbol.asyncDispose]()
  stone.dispose()
})
/** How far a ray from the point travels straight up or down until it meets a collider of the mounted Hallway, or undefined if it meets none within `reach`. */
const cast = ([x, y, z]: Vec3, up: boolean, reach = 10) => mounted.physics.world.castRay(new Ray({
  x,
  y,
  z,
}, {
  x: 0,
  y: up ? 1 : -1,
  z: 0,
}), reach, true)?.timeOfImpact
describe('the Hallway', () => {
  test('climbs from the head of the Antechamber’s flight up its own flight back north beside it, as steep and as wide, to the upper floor 34 risers over the ground floor', () => {
    expect(hallwayLanding.floorY).toBe(antechamberStairs.start[1])
    expect(hallwayLanding.center[1] - hallwayLanding.size[1] / 2).toBeCloseTo(antechamberStairs.start[2], 9)
    // The landing spans both flights, which lie side by side.
    expect(hallwayLanding.size[0]).toBeCloseTo(antechamberStairs.width + hallwayStairs.width, 9)
    expect(hallwayStairs.start[0] + hallwayStairs.width).toBeCloseTo(antechamberStairs.start[0], 9)
    expect(hallwayStairs.rise).toBeCloseTo(antechamberStairs.rise, 9)
    expect(hallwayStairs.run).toBeCloseTo(antechamberStairs.run, 9)
    expect(hallwayStairs.end).toEqual([hallwayStairs.start[0], hallwayLanding.floorY, antechamberStairs.start[2]])
    expect(hallwayStairs.start[1]).toBe(upperFloorY)
    expect(hallwayStairs.start[2]).toBe(antechamberStairs.end[2])
    expect(hallwayUpper.floorY).toBe(upperFloorY)
    expect(hallwayUpper.center[1] + hallwayUpper.size[1] / 2).toBeCloseTo(hallwayStairs.start[2], 9)
    // Its upper floor reaches north to the Lobby’s south wall and lies over the solar hall, its slab clear of the ground floor’s ceilings and of the solar hall’s.
    expect(hallwayUpper.center[1] - hallwayUpper.size[1] / 2).toBe(lobby.southZ)
    expect(upperFloorY - hallwayUpperSlab.floor).toBeGreaterThan(5.87)
    expect(upperFloorY - hallwayUpperSlab.floor).toBeGreaterThan(stairHallHeight + 0.09)
    // It reaches west past the solar hall, but stays clear of the Sienna, both walls’ thickness between them.
    const sienna = slopGallery.room('sienna')
    expect(hallwayUpper.center[0] + hallwayUpper.size[0] / 2).toBeLessThanOrEqual(solarHall.center[0] + solarHall.size[0] / 2)
    expect(hallwayUpper.center[0] - hallwayUpper.size[0] / 2 - 0.21).toBeGreaterThan(sienna.center[0] + sienna.size[0] / 2)
    expect(stairHeadroom).toBe(hallwayUpper.height)
  })
  test('holds a player on its landing, its flight and its upper floor, which all belong to it, while the solar hall under it and the Antechamber’s flight stay the Antechamber’s and Moonfall stays under all of it', () => {
    for (const {center: [x, z], size: [width, depth], floorY} of hallwayFloors) {
      for (const [dx, dz] of [[0, 0], [-0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]]) {
        const position: Vec3 = [x + dx * width, floorY + 1.6, z + dz * depth]
        expect(insideGallery(position)).toBe(true)
        expect(floorHeight(position)).toBeCloseTo(floorY, 9)
        expect(roomAt(position)).toBe('hallway')
      }
    }
    for (const block of hallwayStairs.blocks) {
      const position: Vec3 = [block.position[0], block.top + 1.6, block.position[2]]
      expect(insideGallery(position)).toBe(true)
      expect(floorHeight(position)).toBeCloseTo(block.top, 9)
      expect(roomAt(position)).toBe('hallway')
    }
    for (const block of antechamberStairs.blocks) {
      expect(roomAt([block.position[0], block.top + 1.6, block.position[2]])).toBe('antechamber')
    }
    // Right under the upper floor, high in the solar hall, and in Moonfall under the flights.
    expect(roomAt([solarHall.center[0], stairHallHeight - 0.2, solarHall.center[1]])).toBe('antechamber')
    expect(floorHeight([solarHall.center[0], stairHallHeight - 0.2, solarHall.center[1]])).toBe(0)
    const underMirror = lowerGallery.floorY + ceilingMirrorY - 0.05
    for (const [x, z] of [[hallwayStairs.end[0], hallwayStairs.end[2] - 1], hallwayLanding.center]) {
      expect(roomAt([x, underMirror, z])).toBe('moonfall')
    }
    // Over its ceilings and beside it, there is nothing.
    expect(insideGallery([hallwayUpper.center[0], upperFloorY + hallwayUpper.height + 0.3, hallwayUpper.center[1]])).toBe(false)
    expect(insideGallery([hallwayUpper.center[0] - hallwayUpper.size[0], upperFloorY + 1.6, hallwayUpper.center[1]])).toBe(false)
    expect(insideGallery([hallwayLanding.center[0], hallwayLanding.floorY + 1.6, hallwayLanding.center[1] + hallwayLanding.size[1]])).toBe(false)
  })
  test('its slabs, flight, roof and ceilings hold what lands on them and stop whatever is thrown up', () => {
    for (const {center: [x, z], size: [width, depth], floorY, height} of hallwayFloors) {
      const ceiling = floorY === upperFloorY ? hallwayUpperSlab.ceiling : hallwayLandingSlab.ceiling
      for (const [dx, dz] of [[0, 0], [-0.45, -0.45], [0.45, 0.45]]) {
        const point: Vec3 = [x + dx * width, floorY + 1.6, z + dz * depth]
        expect(cast(point, false)).toBeCloseTo(1.6, 6)
        expect(cast(point, true)).toBeCloseTo(height - ceiling / 2 - 1.6, 6)
      }
    }
    for (const {position, top} of hallwayStairs.blocks) {
      const point: Vec3 = [position[0], top + 1.6, position[2]]
      expect(cast(point, false)).toBeCloseTo(1.6, 6)
      expect(cast(point, true)!).toBeLessThan(hallwayStairs.headroom - 1.6)
    }
    // The upper floor’s slab stays a whole slab’s thickness clear of the ceiling of the solar hall under it.
    expect(cast([solarHall.center[0], stairHallHeight + 0.2, solarHall.center[1]], true)).toBeGreaterThan(upperFloorY - floorThickness - stairHallHeight - 0.3)
  })
  test('leads out through a doorway in the Lobby’s south lunette onto the balcony, which runs along the west attic all the way to the north wall', () => {
    const north = walls.find(wall => wall.id === 'hallway-north')!
    const [door] = north.holes!
    expect(door.name).toBe('balcony')
    expect(north.center[0] + door.u).toBeCloseTo(lobbyBalcony.door.x, 9)
    expect(door.width).toBe(lobbyBalcony.door.width)
    expect(door.height).toBe(lobbyBalcony.door.height)
    expect(north.center[2]).toBe(lobby.southZ)
    // The doorway lies wholly over the balcony.
    expect(lobbyBalcony.door.x - door.width / 2).toBeGreaterThan(lobbyBalcony.wallX + 0.2)
    expect(lobbyBalcony.door.x + door.width / 2).toBeLessThan(lobbyBalcony.edgeX - lobbyBalcony.railing.inset - 0.1)
    expect(lobbyBalcony.floorY).toBe(upperFloorY)
    expect(lobbyBalcony.northZ).toBeCloseTo(lobby.northZ + 0.105, 9)
    for (let z = lobbyBalcony.northZ + 0.1; z < lobby.southZ; z += 0.5) {
      const position: Vec3 = [(lobbyBalcony.wallX + lobbyBalcony.edgeX) / 2, upperFloorY + 1.6, z]
      expect(floorHeight(position)).toBeCloseTo(upperFloorY, 9)
      expect(roomAt(position)).toBe('lobby')
    }
    // Just beyond its edge, the Lobby’s floor lies far below.
    expect(floorHeight([lobbyBalcony.edgeX + 0.1, upperFloorY + 1.6, 0])).toBe(0)
    const doorway: Vec3 = [lobbyBalcony.door.x, upperFloorY + 1.6, lobby.southZ + 0.05]
    expect(roomAt(doorway)).toBe('hallway')
    expect(floorHeight(doorway)).toBeCloseTo(upperFloorY, 9)
  })
  test('the Hallway sees the Lobby through its doorway and the Antechamber down its landing, and the rooms that see its doorway across the Lobby keep it on', () => {
    expect(activations.hallway.rooms).toContain('lobby')
    expect(activations.hallway.rooms).toContain('antechamber')
    for (const room of ['lobby', 'antechamber', 'vesper', 'banquet', 'salon', 'forge'] as const) {
      expect(enabledRooms(slopGallery.fencesIn(room))).toContain('hallway')
    }
    // Moonfall’s stairway stays out of sight from up here too, behind the dome’s walls.
    expect(enabledRooms(slopGallery.fencesIn('hallway'))).not.toContain('moonfall')
  })
})
describe('the way up through the Hallway onto the balcony', () => {
  const offsets = [-0.5, 0, 0.5]
  for (const fps of [30, 120]) {
    for (const ascending of [true, false]) {
      for (const offset of offsets) {
        test(`${ascending ? 'climbs' : 'descends'} it at ${fps} Hz, offset ${offset}`, () => {
          const world = new RAPIER.World({
            x: 0,
            y: -9.81,
            z: 0,
          })
          world.timestep = 1 / fps
          const geometries = walls.filter(wall => wall.room === 'hallway' || wall.id.startsWith('antechamber-stairs_') || wall.id === 'antechamber-west_south').map(wall => ({
            wall,
            geometry: createArchitectureGeometry(wall),
          }))
          try {
            for (const {wall, geometry} of geometries) {
              const rotation = new Quaternion
              rotation.setFromAxisAngle(new Vector3(0, 1, 0), wall.rotation)
              for (const [vertices, indices] of geometry.collision) {
                world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setContactSkin(weldedSurfaceSkin).setTranslation(...wall.center).setRotation(rotation))
              }
            }
            const box = (position: Vec3, size: Vec3, rotation?: Vec3) => {
              const collider = RAPIER.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2).setTranslation(...position)
              if (rotation) {
                const quaternion = new Quaternion
                collider.setRotation(quaternion.setFromEuler(new Euler(...rotation)))
              }
              world.createCollider(collider)
            }
            for (const block of [...antechamberStairBlocks, ...hallwayStairs.blocks]) {
              box(block.position, block.size)
            }
            for (const flight of [antechamberStairs, hallwayStairs]) {
              const roof = flight.beam(stairHeadroom, 0.18, flight.width)
              box(roof.position, roof.size, roof.rotation)
            }
            for (const {center: [x, z], size: [width, depth], floorY, height} of hallwayFloors) {
              const slab = floorY === upperFloorY ? hallwayUpperSlab : hallwayLandingSlab
              box([x, floorY - slab.floor / 2, z], [width, slab.floor, depth])
              box([x, floorY + height, z], [width, slab.ceiling, depth])
            }
            box([solarHall.center[0], -floorThickness / 2, solarHall.center[1]], [solarHall.size[0], floorThickness, solarHall.size[1]])
            // the balcony’s slab, through the doorway onto the balcony
            const balconyBack = lobbyBalcony.wallX - 0.105
            box([(balconyBack + lobbyBalcony.edgeX) / 2, upperFloorY - lobbyBalcony.thickness / 2, (lobbyBalcony.northZ + lobbyBalcony.southZ) / 2], [lobbyBalcony.edgeX - balconyBack, lobbyBalcony.thickness, lobbyBalcony.southZ - lobbyBalcony.northZ])
            const [riseX] = antechamberStairs.start
            const [flightX] = hallwayStairs.start
            const landingZ = hallwayLanding.center[1]
            const path: Array<readonly [number, number]> = [
              [solarHall.center[0] + offset, solarHall.center[1]],
              [riseX + offset, antechamberStairs.end[2] - 0.5],
              [riseX + offset, landingZ],
              [flightX + offset, landingZ],
              [flightX + offset, hallwayStairs.end[2] - 0.3],
              [flightX + offset, hallwayUpper.center[1]],
              [lobbyBalcony.door.x + offset * 0.4, hallwayUpper.center[1] - 2],
              [lobbyBalcony.door.x + offset * 0.4, lobby.southZ - 1.5],
            ]
            if (!ascending) {
              path.reverse()
            }
            const startY = ascending ? 0 : upperFloorY
            const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(path[0][0], startY + 0.04, path[0][1]))
            const collider = world.createCollider(RAPIER.ColliderDesc.capsule(0.5, 0.3).setTranslation(0, 0.8, 0), body)
            const motor = new EgoMotor(RAPIER, world, body, collider)
            const facing = new Quaternion
            try {
              for (let i = 0; i < 30; i++) {
                motor.step(world.timestep, {}, facing)
                world.step()
              }
              let target = 1
              for (let i = 0; i < fps * 30 && target < path.length; i++) {
                const position = body.translation()
                const dx = path[target][0] - position.x
                const dz = path[target][1] - position.z
                if (Math.hypot(dx, dz) < Math.max(0.14, 3 / fps)) {
                  target++
                  continue
                }
                facing.setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-dx, -dz))
                motor.step(world.timestep, {forward: true}, facing)
                world.step()
              }
              expect(target).toBe(path.length)
              for (let i = 0; i < 60; i++) {
                motor.step(world.timestep, {}, facing)
                world.step()
              }
              expect(body.translation().y).toBeCloseTo((ascending ? upperFloorY : 0) + 0.02, 2)
              expect(motor.grounded).toBe(true)
            } finally {
              motor.dispose()
            }
          } finally {
            world.free()
            for (const {geometry} of geometries) {
              geometry.dispose()
            }
          }
        })
      }
    }
  }
})
