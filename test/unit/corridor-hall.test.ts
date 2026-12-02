import {afterAll, expect, test} from 'bun:test'

import {Box3, FrontSide, Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import {corridorHallDeck, corridorHallSpan, corridorPassage} from '../../src/lib/gallery/corridor.ts'
import {corridorHall, corridorHallOpening, corridorHallRibs} from '../../src/lib/gallery/corridorHall.ts'
import CorridorHallGeometry from '../../src/lib/gallery/CorridorHallGeometry.ts'
import {polygonBounds} from '../../src/lib/gallery/floorPolygons.ts'
import {triangleCount} from '../../src/lib/geometry.ts'

const hall = new CorridorHallGeometry
const material = new MeshBasicMaterial({side: FrontSide})
const meshes = hall.collisionParts.map(geometry => new Mesh(geometry, material))
const {x, north, south, height, floorY, ribDepth} = corridorHall
afterAll(() => {
  material.dispose()
  hall.dispose()
})
test('the hall stays within its original width, deck and roof levels and its two elbow cuts', () => {
  const span = corridorPassage.spans[corridorHallSpan]
  expect(north).toBeCloseTo(span.start[1] + span.from, 8)
  expect(south).toBeCloseTo(span.start[1] + span.to, 8)
  expect(floorY).toBe(corridorPassage.floorY)
  expect(corridorPassage.height).toBe(height)
  const {center, size} = polygonBounds(corridorHallDeck)
  expect(center).toEqual([expect.closeTo(x), expect.closeTo((north + south) / 2)])
  expect(size).toEqual([expect.closeTo(corridorPassage.width), expect.closeTo(south - north)])
  const parts = [...hall.collisionParts, hall.pins]
  const bounds = new Box3
  for (const geometry of parts) {
    const positions = geometry.getAttribute('position')
    const normals = geometry.getAttribute('normal')
    expect(normals.count).toBe(positions.count)
    expect([...positions.array, ...normals.array].every(Number.isFinite)).toBe(true)
    bounds.union(geometry.boundingBox!)
  }
  expect(bounds.min.z).toBeCloseTo(north, 5)
  expect(bounds.max.z).toBeCloseTo(south, 5)
  expect(bounds.min.x).toBeGreaterThan(x - corridorPassage.width / 2)
  expect(bounds.max.x).toBeLessThan(x + corridorPassage.width / 2)
  expect(hall.shell.boundingBox!.max.y).toBeCloseTo(floorY + height, 5)
  // Timbers need a slight seat behind the planks but must not stick out past the roof slab.
  expect(bounds.max.y).toBeLessThan(floorY + height + 0.02)
  expect(parts.reduce((sum, part) => sum + triangleCount(part), 0)).toBeLessThanOrEqual(8192)
})
test('the ribs frame the window as one bay and the full-width deck stays clear', () => {
  const [, before, after] = corridorHallRibs
  expect(before + ribDepth / 2).toBeLessThan(corridorHallOpening.north - 0.4)
  expect(after - ribDepth / 2).toBeGreaterThan(corridorHallOpening.south + 0.4)
  const direction = new Vector3(0, 0, 1)
  for (const offset of [-1.4, -0.75, 0, 0.75, 1.4]) {
    for (const level of [0.06, 0.5, 1.16, 1.7]) {
      const ray = new Raycaster(new Vector3(x + offset, floorY + level, north - 0.02), direction, 0, south - north + 0.04)
      expect(ray.intersectObjects(meshes)).toHaveLength(0)
    }
  }
})
test('solid bulkheads close the shoulders and crown of the arch at both elbows', () => {
  const samples = [[0, 3.35], [0.97, 3.24], [1.55, 3.07], [1.8, 2.52], [1.85, 1.25]]
  for (const [at, intoHall] of [[north, 1], [south, -1]] as const) {
    for (const [offset, level] of samples) {
      for (const side of [-1, 1]) {
        const ray = new Raycaster(new Vector3(x + side * offset, floorY + level, at - intoHall * 0.15), new Vector3(0, 0, intoHall), 0, 0.3)
        const hits = ray.intersectObjects(meshes)
        expect(hits[0].point.z).toBeCloseTo(at, 5)
        const faces = new Set(hits.filter(hit => Math.abs(hit.point.z - at) < 0.0001).map(hit => hit.object))
        expect(faces.size).toBe(1)
      }
    }
  }
})
