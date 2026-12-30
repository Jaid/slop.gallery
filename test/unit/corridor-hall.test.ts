import {afterAll, describe, expect, test} from 'bun:test'

import {DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import {createArchitectureGeometry} from '../../src/lib/gallery/architecture.ts'
import corridor, {corridorHallFloor, corridorPassage, corridorUnlined} from '../../src/lib/gallery/corridor.ts'
import corridorHall, {corridorHallCeiling, corridorHallLanterns, corridorHallWallIds} from '../../src/lib/gallery/corridorHall.ts'
import CorridorHallGeometry from '../../src/lib/gallery/CorridorHallGeometry.ts'
import {lodgeWindow} from '../../src/lib/gallery/lodge.ts'
import TimberGeometry from '../../src/lib/gallery/passages/TimberGeometry.ts'
import cloth from '../../src/rooms/corridor/components/CorridorHall/rugs/cloth.ts'
import kilim from '../../src/rooms/corridor/components/CorridorHall/rugs/kilim.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'
import walls from './fixtures/gallery.ts'

const {centerX, floorY, northZ, southZ, faceX, frameZs, bays} = corridorHall
const hall = new CorridorHallGeometry
const rugCloth = cloth(kilim)
const lining = TimberGeometry.passage(corridorPassage, [], corridorUnlined)
const material = new MeshBasicMaterial({side: DoubleSide})
const hallWalls = walls.filter(wall => wall.room === 'corridor').map(wall => {
  const geometry = createArchitectureGeometry(wall)
  const mesh = new Mesh(geometry.surface, material)
  mesh.position.set(...wall.center)
  mesh.rotation.y = wall.rotation
  mesh.updateMatrixWorld()
  return {
    wall,
    geometry,
    mesh,
  }
})
const timber = new Mesh(hall.timber, material)
const boarding = new Mesh(hall.boarding, material)
const solids = [timber, boarding, new Mesh(lining.shell, material), new Mesh(lining.ribs, material), ...hallWalls.map(({mesh}) => mesh)]
afterAll(() => {
  hall.dispose()
  rugCloth.dispose()
  lining.dispose()
  material.dispose()
  for (const {geometry} of hallWalls) {
    geometry.dispose()
  }
})
const firstHit = (origin: Vector3, direction: Vector3, far = Infinity) => {
  const ray = new Raycaster(origin, direction.clone().normalize(), 0, far)
  return ray.intersectObjects(solids)[0]
}
describe('the Corridor’s long hall', () => {
  test('stands between its elbows, its frames evenly spaced round the Lodge’s window and flush with both ends', () => {
    expect(corridorHallFloor.every(([x]) => Math.abs(Math.abs(x - centerX) - corridorHall.halfWidth) < 1e-9)).toBe(true)
    expect(Math.min(...corridorHallFloor.map(([, z]) => z))).toBeCloseTo(northZ, 9)
    expect(Math.max(...corridorHallFloor.map(([, z]) => z))).toBeCloseTo(southZ, 9)
    expect(frameZs[0] - corridorHall.frameDepth / 2).toBeCloseTo(northZ, 9)
    expect(frameZs.at(-1)! + corridorHall.frameDepth / 2).toBeCloseTo(southZ, 9)
    const lengths = bays.map(([north, south]) => south - north)
    for (const length of lengths.slice(1)) {
      expect(length).toBeCloseTo(lengths[1], 9)
    }
    // The shorter bay at the north end is still long enough for a work between its posts.
    expect(lengths[0]).toBeGreaterThan(lengths[1] * 0.75)
    expect(lengths[0]).toBeLessThanOrEqual(lengths[1] + 1e-9)
    const [north, south] = bays[corridorHall.windowBay]
    expect((north + south) / 2).toBeCloseTo(lodgeWindow.z, 9)
  })
  test('is a single model whose geometry is finite', () => {
    for (const part of [hall.timber, hall.boarding, rugCloth]) {
      for (const attribute of Object.values(part.attributes)) {
        expect([...attribute.array].every(Number.isFinite)).toBe(true)
      }
    }
    // Every timber carries its grain for the oak’s material.
    expect(hall.timber.getAttribute('woodGrain').count).toBe(hall.timber.getAttribute('position').count)
  })
  test('centers a whole rug under each lantern and leaves the boards bare under every frame', () => {
    const rugs = new Mesh(rugCloth, material)
    const down = new Vector3(0, -1, 0)
    const rugAt = (x: number, z: number) => {
      const ray = new Raycaster(new Vector3(x, floorY + 1, z), down)
      return ray.intersectObject(rugs)[0]
    }
    for (const {light: [x, , z]} of corridorHallLanterns) {
      const hit = rugAt(x, z)
      // It is laid like cloth, a hair lower here and there, and mapped in meters from its middle.
      expect(hit.point.y - floorY).toBeGreaterThan(kilim.thickness * 0.9)
      expect(hit.point.y - floorY).toBeLessThanOrEqual(kilim.thickness)
      expect(Math.hypot(...hit.uv!)).toBeLessThan(0.01)
    }
    for (const z of frameZs) {
      expect(rugAt(centerX, z)).toBeUndefined()
    }
  })
  test('rises to its crown under the boarding, which closes over the whole hall from wall to wall', () => {
    for (let z = northZ + 0.05; z < southZ; z += 0.37) {
      for (const x of [-1.85, -1.2, -0.5, 0.3, 1.05, 1.8]) {
        const origin = new Vector3(centerX + x, floorY + 2.6, z)
        const hit = firstHit(origin, new Vector3(0, 1, 0))
        expect(hit).toBeDefined()
        // It never reaches higher than the boarding’s underside there.
        expect(hit.point.y).toBeLessThanOrEqual(floorY + corridorHallCeiling(x) + 0.011)
      }
    }
    expect(corridorHallCeiling(0)).toBe(corridorHall.roof.crown)
    expect(corridorHallCeiling(corridorHall.wallPlate.face)).toBeCloseTo(corridorHall.wallPlate.top, 9)
  })
  test('closes over the tops of its walls and above the elbows’ lower ceilings at both ends', () => {
    // Just over the walls’ top, out through the wall plates.
    for (const side of [-1, 1]) {
      for (let z = northZ + 0.1; z < southZ; z += 1.3) {
        const hit = firstHit(new Vector3(centerX, floorY + 3.15, z), new Vector3(side, 0, 0))
        expect(hit.object).toBe(timber)
        expect(Math.abs(hit.point.x - centerX)).toBeLessThan(corridorHall.halfWidth)
      }
    }
    // Lengthwise at either end, above the elbows’ 3.4 m ceilings: the gables.
    for (const [z, direction] of [[northZ + 1, -1], [southZ - 1, 1]] as const) {
      for (const x of [-1.5, -0.6, 0.4, 1.4]) {
        for (const height of [3.45, 3.7, 4]) {
          if (height > corridorHallCeiling(x) - 0.02) {
            continue
          }
          const hit = firstHit(new Vector3(centerX + x, floorY + height, z), new Vector3(0, 0, direction), 2)
          expect(hit).toBeDefined()
          expect(Math.abs(hit.point.z - z)).toBeLessThan(1.02)
        }
      }
    }
  })
  test('keeps a clear walk down its middle and its sides, between the posts and the walls', () => {
    for (let z = northZ - 0.5; z < southZ + 0.5; z += 0.1) {
      for (const height of [0.1, 0.9, 1.8]) {
        // Across the walk, 2.4 m wide: past the plinths.
        const origin = new Vector3(centerX - 1.2, floorY + height, z)
        expect(firstHit(origin, new Vector3(1, 0, 0), 2.4)).toBeUndefined()
      }
      // Headroom down the hall up to the tie beams.
      if (z <= northZ || z >= southZ) {
        continue
      }
      const up = firstHit(new Vector3(centerX + 0.6, floorY + 0.1, z), new Vector3(0, 1, 0))
      expect(up.point.y - floorY).toBeGreaterThan(2.9)
    }
  })
  test('lines its walls with timbers that stand proud of them and never share their faces', () => {
    for (const side of [-1, 1]) {
      for (const z of [frameZs[3], (bays[4][0] + bays[4][1]) / 2]) {
        for (const height of [0.08, corridorHall.chairRail.middle, 1.6, 2.6]) {
          const ray = new Raycaster(new Vector3(centerX, floorY + height, z), new Vector3(side, 0, 0))
          const hits = ray.intersectObjects(solids)
          const wall = hits.find(hit => hit.object !== timber)!
          expect(Math.abs(wall.point.x - centerX)).toBeCloseTo(faceX, 5)
          if (hits[0].object === timber) {
            expect(wall.distance - hits[0].distance).toBeGreaterThan(0.015)
          }
        }
      }
    }
  })
  test('has walls of its own surface, which its slots hang on, between its posts and clear of the Lodge’s window', () => {
    const ids = new Set<string>(corridorHallWallIds)
    expect(walls.filter(wall => ids.has(wall.id)).every(wall => wall.sticky !== false && wall.reservations!.length === frameZs.length + 2)).toBe(true)
    const slots = slopGallery.portraitSlots().filter(slot => slot.id.startsWith('corridor-'))
    expect(slots).toHaveLength(bays.length * 2 - 1)
    for (const slot of slots) {
      expect(ids.has(slot.wallId)).toBe(true)
      expect(slot.priority).toBeLessThan(0)
      const [, , z] = slot.position
      expect(bays.some(([north, south]) => Math.abs(z - (north + south) / 2) < 1e-9)).toBe(true)
      expect(Math.abs(z - lodgeWindow.z) > 1 || slot.wallId === corridorHallWallIds[1]).toBe(true)
    }
    // The default works hang elsewhere first.
    expect(slopGallery.portraitSlots().filter(slot => !slot.id.startsWith('corridor-')).every(slot => slot.priority >= 0)).toBe(true)
  })
  test('hangs a lantern under its ridge in the middle of every bay, each with its own lamp', () => {
    expect(corridorHallLanterns).toHaveLength(bays.length)
    const room = slopGallery.room('corridor')
    for (const [bay, {anchor, light}] of corridorHallLanterns.entries()) {
      expect(anchor[1]).toBeCloseTo(floorY + corridorHall.roof.crown - corridorHall.ridge.depth, 9)
      // The ridge beam is right above it.
      const hit = firstHit(new Vector3(light[0], light[1] + 0.4, light[2]), new Vector3(0, 1, 0))
      expect(hit.point.y).toBeCloseTo(anchor[1], 5)
      expect(room.room.lamps.has(`lantern_bay_${bay}`)).toBe(true)
    }
    expect(slopGallery.roomAt([centerX, floorY + corridor.height + 0.6, (northZ + southZ) / 2])?.id).toBe('corridor')
  })
  test('holds the player and loose works in its air up to the crown of its roof, above the elbows’ lower ceilings, and nothing over it', () => {
    const z = (northZ + southZ) / 2
    for (const height of [0.1, corridor.height - 0.1, corridor.height + 0.6, corridorHall.roof.crown - 0.05]) {
      expect(slopGallery.contains([centerX, floorY + height, z])).toBe(true)
    }
    expect(slopGallery.contains([centerX, floorY + corridorHall.roof.crown + 0.5, z])).toBe(false)
    // The elbows beyond its ends keep the passage’s ceiling.
    expect(slopGallery.contains([centerX, floorY + corridor.height + 0.6, northZ - 1])).toBe(false)
  })
})
