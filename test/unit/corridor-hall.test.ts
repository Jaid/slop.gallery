import {afterAll, expect, test} from 'bun:test'

import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import {corridorHallFloor, corridorStairs, corridorTurnPaving, corridorTurnTimberSpans} from '../../src/lib/gallery/corridor.ts'
import CorridorHallGeometry from '../../src/lib/gallery/corridor/CorridorHallGeometry.ts'
import {corridorBays, corridorHall, corridorPortals, corridorTurnLanterns} from '../../src/lib/gallery/corridorHall.ts'
import {insidePolygon, polygonBounds} from '../../src/lib/gallery/floorPolygons.ts'
import {lodgeWindow} from '../../src/lib/gallery/lodge.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'

const geometry = new CorridorHallGeometry
const material = new MeshBasicMaterial
const {clearHalfWidth, floorY, meridian, north, south, x} = corridorHall
const up = new Vector3(0, 1, 0)
const upwardRay = (dx: number, z: number) => new Raycaster(new Vector3(x + dx, floorY + 2.45, z), up)
afterAll(() => {
  geometry.dispose()
  material.dispose()
})
test('the bays lay out exactly between the timber turns, with room for the original Lodge window', () => {
  const {center, size} = polygonBounds(corridorHallFloor)
  expect(center[1] - size[1] / 2).toBeCloseTo(north, 8)
  expect(center[1] + size[1] / 2).toBeCloseTo(south, 8)
  expect(size[0]).toBe(4)
  expect(corridorBays[0].start).toBeCloseTo(north, 8)
  expect(corridorBays.at(-1)!.end).toBeCloseTo(south, 8)
  expect(corridorPortals).toHaveLength(corridorBays.length + 1)
  const specialBays = corridorBays.filter(({kind}) => kind !== 'regular')
  expect(specialBays.map(({kind}) => kind)).toEqual(['window', 'meridian'])
  expect(specialBays[0].center).toBeCloseTo(lodgeWindow.z, 8)
  expect(specialBays[1].center).toBeCloseTo(meridian, 8)
  for (const [i, {center: z, start, end, length}] of corridorBays.entries()) {
    const before = corridorPortals[i]
    const after = corridorPortals[i + 1]
    expect(z - length / 2).toBeGreaterThan(before.center + before.depth / 2)
    expect(z + length / 2).toBeLessThan(after.center - after.depth / 2)
    if (i > 0) {
      expect(start).toBe(corridorBays[i - 1].end)
    }
    expect(end - start).toBeGreaterThan(4)
  }
  const rim = lodgeWindow.width / 2 + lodgeWindow.lining
  expect(corridorPortals.every(({center: z, depth}) => Math.abs(z - lodgeWindow.z) > depth / 2 + rim)).toBe(true)
  // No duplicate paving or legacy lining beneath the new hall.
  expect(corridorTurnPaving.some(floor => insidePolygon(floor, x, meridian))).toBe(false)
  expect(corridorTurnTimberSpans.every(({start, end}) => Math.min(start[2], end[2]) >= south || Math.max(start[2], end[2]) <= north)).toBe(true)
})
test('the glass faces down below every coffer and the vault is closed on both sides', () => {
  const glass = new Mesh(geometry.glass, material)
  const ceiling = new Mesh(geometry.vault, material)
  for (const {kind, center: z, height, lamp} of corridorBays) {
    const ray = upwardRay(kind === 'meridian' ? 0.94 : 0.26, z)
    const lens = ray.intersectObject(glass)[0]
    expect(lens.point.y).toBeCloseTo(floorY + height + 0.004, 5)
    expect(lamp[1]).toBeLessThan(lens.point.y - 0.3)
    expect(ray.intersectObject(ceiling)[0].point.y).toBeGreaterThan(lens.point.y)
    for (const side of [-1, 1]) {
      const atWall = upwardRay(side * (clearHalfWidth - 0.004), z).intersectObject(ceiling)[0].point.y
      // Even at the window, the fitted vault clears the head and joins the wall.
      expect(atWall).toBeGreaterThan(lodgeWindow.top + lodgeWindow.lining)
      expect(atWall).toBeLessThan(floorY + corridorHall.crown)
    }
  }
})
test('the architecture keeps the full 3 m central walking lane free of projections', () => {
  const meshes = geometry.collisionParts.map(part => new Mesh(part, material))
  for (const dx of [-1.5, -1.15, 0, 1.15, 1.5]) {
    for (const height of [0.11, 0.61, 1.16, 1.63, 2.15]) {
      for (const direction of [-1, 1]) {
        const start = direction > 0 ? north : south
        const ray = new Raycaster(new Vector3(x + dx, floorY + height, start), new Vector3(0, 0, direction), 0, south - north)
        expect(ray.intersectObjects(meshes)).toHaveLength(0)
      }
    }
  }
  const parts = [geometry.vault, geometry.portals, geometry.housings, geometry.bronze, geometry.glass, geometry.dial, geometry.displays, geometry.displayGlass, geometry.dialBase]
  expect(parts.reduce((sum, part) => sum + triangleCount(part), 0)).toBeLessThan(20_000)
  for (const {attributes} of parts) {
    for (const attribute of Object.values(attributes)) {
      expect(attribute.array.every(Number.isFinite)).toBe(true)
    }
  }
})
test('the hallway sounds like stone, but the turns and stair still sound like boards', () => {
  const room = slopGallery.room('corridor')
  for (const {center: z} of corridorBays) {
    expect(room.groundSurface([x, floorY, z])).toBe('stone')
  }
  for (const {anchor: [tx, , tz]} of corridorTurnLanterns) {
    expect(room.groundSurface([tx, floorY, tz])).toBe('hollow')
  }
  const [first] = corridorStairs.blocks
  expect(room.groundSurface(first.position)).toBe('hollow')
})
