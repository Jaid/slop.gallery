import type {Vec3} from '../../src/lib/gallery/types.ts'

import {afterAll, describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import EgoMotor from 'ego-player/motor'
import {vec3} from 'math'
import {Box3, Euler, Mesh, MeshBasicMaterial, Quaternion, Raycaster, Vector3} from 'three/webgpu'

import {antechamberArch, stairHalls} from '../../src/lib/gallery/antechamber.ts'
import {createArchitectureGeometry} from '../../src/lib/gallery/architecture.ts'
import {baseboardCapFront, defaultBaseboardHeight, wallEndBoard, wallFace} from '../../src/lib/gallery/architectureDimensions.ts'
import {floorThickness} from '../../src/lib/gallery/floors.ts'
import {hallwayFloors, hallwayFloorsAt, hallwayStairBlocks, hallwayStairs, hallwayStairWallDepth} from '../../src/lib/gallery/hallway.ts'
import {lobbyBalcony} from '../../src/lib/gallery/lobbyBalcony.ts'
import {stairFlights} from '../../src/lib/gallery/staircase.ts'
import {stairHeadroom} from '../../src/lib/gallery/stairs/StairFlight.ts'
import {weldedSurfaceSkin} from '../../src/lib/physics/weldedSurface.ts'
import {enabledRooms, litFences} from '../../src/worlds/gallery/activations.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'
import {openings} from '../../src/worlds/gallery/relations.ts'
import walls, {floorHeight, insideGallery} from './fixtures/gallery.ts'
import {solidVolume} from './fixtures/geometry.ts'

await RAPIER.init()
const {crossingHead, landing} = hallwayFloors
const {solar} = hallwayStairs
const blocks = hallwayStairBlocks(solar)
const solarHall = stairHalls.west
const flightWalls = walls.filter(wall => wall.id.startsWith('hallway-stairs_solar_'))
const material = new MeshBasicMaterial
afterAll(() => {
  material.dispose()
})
/** The wall’s surface as a mesh in the museum’s frame. */
const wallMesh = (id: string) => {
  const wall = walls.find(value => value.id === id)!
  const geometry = createArchitectureGeometry(wall)
  const mesh = new Mesh(geometry.surface, material)
  mesh.position.set(...wall.center)
  mesh.rotation.y = wall.rotation
  mesh.updateMatrixWorld(true)
  return {
    mesh,
    geometry,
  }
}
describe('the Hallway’s flight up out of the solar hall', () => {
  test('climbs as steep as the stairs down to Moonfall, 20 cm risers on 40 cm treads, its roof as high over it as theirs, to a landing a riser short of halfway up to the lowest floor clear of the ground floor’s ceilings', () => {
    const [upper] = stairFlights
    expect(solar.rise).toBeCloseTo(0.2, 9)
    expect(solar.run).toBeCloseTo(0.4, 9)
    expect(solar.rise).toBeCloseTo(upper.rise, 9)
    expect(solar.run).toBeCloseTo(upper.run, 9)
    expect(solar.end).toEqual([solarHall.center[0], 0, solarHall.center[1] + solarHall.size[1] / 2])
    expect(solar.headroom).toBe(stairHeadroom)
    expect(landing.floorY).toBe(solar.start[1])
    expect(landing.center[1] - landing.size[1] / 2).toBeCloseTo(solar.start[2], 9)
    // The floor above lies a whole number of risers up, the fewest whose slab clears the ground floor’s ceilings, which reach 5.87 m, and the landing a riser short of halfway.
    const risers = Math.round(lobbyBalcony.floorY / solar.rise)
    expect(risers * solar.rise).toBeCloseTo(lobbyBalcony.floorY, 9)
    expect(lobbyBalcony.floorY - floorThickness).toBeGreaterThan(5.87)
    expect(lobbyBalcony.floorY - solar.rise - floorThickness).toBeLessThan(5.87)
    expect(solar.count).toBe((risers - 1) / 2)
  })
  test('its blocks and walls reach no lower than the ground floor’s slab, the walls closing every tread’s edge', () => {
    for (const block of blocks) {
      expect(block.position[1] - block.size[1] / 2).toBeGreaterThanOrEqual(-floorThickness - 1e-9)
      expect(block.position[1] + block.size[1] / 2).toBeCloseTo(block.top, 9)
    }
    expect(blocks.at(-1)!.size[1]).toBeCloseTo(floorThickness, 9)
    // each tread a riser under the grade at its back, and the walls deeper still
    expect(hallwayStairWallDepth(solar)).toBeGreaterThan(solar.rise)
    expect(flightWalls).toHaveLength(2)
    for (const {id} of flightWalls) {
      const {mesh, geometry} = wallMesh(id)
      try {
        const bounds = new Box3
        expect(bounds.setFromObject(mesh).min.y).toBeGreaterThanOrEqual(-floorThickness - 1e-6)
        const side = Math.sign(mesh.position.x - solar.end[0])
        for (const block of solar.blocks) {
          for (const edge of [-0.499, 0, 0.499]) {
            const z = block.position[2] + block.size[2] * edge
            const ray = new Raycaster(new Vector3(block.position[0], block.top + 0.001, z), new Vector3(side, 0, 0), 0, solar.width / 2 + 0.5)
            expect(ray.intersectObject(mesh).length).toBeGreaterThan(0)
          }
        }
      } finally {
        geometry.dispose()
      }
    }
  })
  for (const fps of [30, 60, 120]) {
    for (const ascending of [true, false]) {
      for (const offset of [-0.6, 0, 0.6]) {
        test(`${ascending ? 'climbs' : 'descends'} it at ${fps} Hz, offset ${offset}`, () => {
          const world = new RAPIER.World({
            x: 0,
            y: -9.81,
            z: 0,
          })
          world.timestep = 1 / fps
          const geometries = walls.filter(wall => flightWalls.includes(wall) || wall.id.startsWith('hallway-landing_') || wall.id === 'antechamber-west_south').map(wall => ({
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
            for (const block of blocks) {
              box(block.position, block.size)
            }
            const roof = solar.beam(stairHeadroom, 0.18, solar.width)
            box(roof.position, roof.size, roof.rotation)
            const [landingX, landingZ] = landing.center
            const [landingWidth, landingDepth] = landing.size
            box([landingX, landing.floorY - landing.thickness / 2, landingZ], [landingWidth, landing.thickness, landingDepth])
            box([landingX, landing.floorY + stairHeadroom, landingZ], [landingWidth, 0.18, landingDepth])
            box([solarHall.center[0], -floorThickness / 2, solarHall.center[1]], [solarHall.size[0], floorThickness, solarHall.size[1]])
            // straight up the flight through the arch at its head, onto the landing beside the foot of the Hallway’s west flight
            const path: Array<readonly [number, number]> = [[solarHall.center[0] + offset, solarHall.center[1]], [solar.end[0] + offset, solar.end[2] - 0.5], [solar.start[0] + offset, landingZ]]
            if (!ascending) {
              path.reverse()
            }
            const startY = ascending ? 0 : landing.floorY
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
              for (let i = 0; i < fps * 16 && target < path.length; i++) {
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
              expect(body.translation().y).toBeCloseTo((ascending ? landing.floorY : 0) + 0.02, 2)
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
  test('leaves the solar hall through its doorway, as wide as the flight, which is where the Hallway begins', () => {
    const doorway = walls.find(wall => wall.id === 'antechamber-west_south')!.holes!.find(hole => hole.name === 'stairs')!
    expect(doorway.width).toBe(solar.width)
    expect(solar.width).toBe(antechamberArch.width)
    expect(openings.filter(({rooms}) => rooms.includes('antechamber') && rooms.includes('hallway')).map(({holes}) => holes)).toEqual([[['antechamber-west_south', 'stairs']]])
    for (const {room} of flightWalls) {
      expect(room).toBe('hallway')
    }
  })
  test('runs on under the landing at the head of the crossing, each of both floors holding whoever is on it', () => {
    const [x, z] = crossingHead.center
    const tread = solar.floorAt(x, z)!
    expect(hallwayFloorsAt(x, z).toSorted((a, b) => a - b)).toEqual([tread, crossingHead.floorY])
    for (const floor of [tread, crossingHead.floorY]) {
      expect(insideGallery([x, floor + 1.6, z])).toBe(true)
      expect(floorHeight([x, floor + 1.6, z])).toBe(floor)
    }
    // Beside the landing, nothing lies over the flight.
    const [besideX, besideZ] = [solar.start[0], crossingHead.center[1] + crossingHead.size[1] / 2 + 1]
    expect(hallwayFloorsAt(besideX, besideZ)).toHaveLength(1)
    expect(insideGallery([besideX, crossingHead.floorY + 1.6, besideZ])).toBe(false)
  })
  test('shows from the Banquet across the Lobby, which keeps the Hallway and the lamp over its landing on there', () => {
    const eye: Vec3 = [9.5, 1.62, -2.3]
    const step: Vec3 = [-7.6, 1.2, solar.end[2] + 0.1]
    const direction = vec3.sub(vec3.create(), step, eye)
    expect(slopGallery.roomAt(eye)?.id).toBe('banquet')
    expect(slopGallery.wallDistance(eye, vec3.normalize(direction, direction))).toBeGreaterThan(vec3.distance(eye, step))
    expect(enabledRooms(slopGallery.fencesIn('banquet'))).toContain('hallway')
    expect(litFences('hallway', 'hallway-landing')).toContain('banquet')
  })
})
describe('the boards over the ends of the flight’s walls', () => {
  test('cover them in the doorway of the solar hall from the floor to the lintel, round onto the paper, the baseboards ending flush with them', () => {
    expect(flightWalls).toHaveLength(2)
    const {lap, thickness} = wallEndBoard
    for (const {id, center: [wallX]} of flightWalls) {
      const {geometry, mesh} = wallMesh(id)
      const trim = new Mesh(geometry.trim[0], material)
      trim.applyMatrix4(mesh.matrixWorld)
      trim.updateMatrixWorld(true)
      const into = Math.sign(solar.end[0] - wallX)
      const first = (origin: Vec3, direction: Vec3) => {
        const ray = new Raycaster(new Vector3(...origin), new Vector3(...direction), 0, 1)
        const hits = ray.intersectObjects([mesh, trim])
        expect(hits.length).toBeGreaterThan(0)
        // a single surface in front
        expect(hits.filter(hit => hit.distance - hits[0].distance < 1e-5)).toHaveLength(1)
        return hits[0]
      }
      try {
        for (const y of [0.01, 0.5, 1.62, 3, 3.59]) {
          // From the hall, the whole depth of the wall, where its paper used to show.
          for (const depth of [0.004, wallFace / 2, wallFace, wallFace + thickness - 0.004]) {
            const hit = first([wallX + into * depth, y, solar.end[2] - 0.5], [0, 0, 1])
            expect(hit.object).toBe(trim)
            expect(hit.point.z).toBeCloseTo(solar.end[2] - thickness, 5)
          }
          if (y < 0.5) {
            continue
          }
          // From the stairs, the board and then the paper.
          for (const [along, part, front] of [[lap - 0.004, trim, wallFace + thickness], [lap + 0.004, mesh, wallFace]] as const) {
            const hit = first([wallX + into * 0.6, y, solar.end[2] + along], [-into, 0, 0])
            expect(hit.object).toBe(part)
            expect(Math.abs(hit.point.x - wallX)).toBeCloseTo(front, 5)
          }
        }
        const baseboard = first([wallX + into * (baseboardCapFront - 0.004), defaultBaseboardHeight - 0.02, solar.end[2] - 0.5], [0, 0, 1])
        expect(baseboard.point.z).toBeCloseTo(solar.end[2] - thickness, 5)
        // The board rakes with its wall, down to the lintel at its front.
        const vertices = Array.from({length: geometry.trim[0].getAttribute('position').count}, (_, vertex) => trim.getVertexPosition(vertex, new Vector3).applyMatrix4(trim.matrixWorld))
        const front = vertices.filter(({z}) => Math.abs(z - solar.end[2] + thickness) < 1e-5)
        expect(Math.max(...front.map(({y}) => y))).toBeCloseTo(3.6, 5)
      } finally {
        geometry.dispose()
      }
    }
  })
  test('stand only there, and add no more than their own wood to a wall', () => {
    expect(walls.filter(wall => wall.endBoards?.some(Boolean))).toEqual(flightWalls)
    const plain = {
      id: 'study-wall',
      room: 'study',
      center: [0, 0, 0] as Vec3,
      rotation: 0,
      width: 4,
      height: 3,
    }
    const volume = (endBoards?: readonly [boolean, boolean]) => {
      const geometry = createArchitectureGeometry({
        ...plain,
        endBoards,
      })
      try {
        return solidVolume(geometry.trim[0])
      } finally {
        geometry.dispose()
      }
    }
    const bare = volume()
    const [left, right, both] = [volume([true, false]), volume([false, true]), volume([true, true])]
    expect(left).toBeGreaterThan(bare)
    expect(right).toBeCloseTo(left, 6)
    expect(both - bare).toBeCloseTo(2 * (left - bare), 6)
    expect(volume([false, false])).toBe(bare)
    for (const unfit of [{curveRadius: 8}, {trimStyle: 'none' as const}]) {
      expect(() => createArchitectureGeometry({
        ...plain,
        ...unfit,
        endBoards: [true, false],
      })).toThrow(RangeError)
    }
  })
})
