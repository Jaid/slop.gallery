import {afterAll, expect, test} from 'bun:test'

import {MeshBVH} from 'three-mesh-bvh'
import {FrontSide, Ray, Vector3} from 'three/webgpu'

import {arcadePaving, corridorBoards, corridorLanding, corridorPassage, corridorArcade as hall, lodgeThreshold} from '../../src/lib/gallery/corridor.ts'
import {polygonArea, polygonBounds} from '../../src/lib/gallery/floorPolygons.ts'
import {lodgeWindow} from '../../src/lib/gallery/lodge.ts'
import ArcadeGeometry from '../../src/rooms/corridor/arcade/ArcadeGeometry.ts'
import {columns, rows, transomIndex} from '../../src/rooms/corridor/arcade/fanlights.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'

const geometry = new ArcadeGeometry
afterAll(() => geometry.dispose())
test('the new pavement replaces exactly the straight floor between the elbows, and only there do steps sound on stone', () => {
  const {center, size} = polygonBounds(arcadePaving)
  expect(center[0]).toBe(hall.x)
  expect(center[1] - size[1] / 2).toBeCloseTo(hall.from, 6)
  expect(center[1] + size[1] / 2).toBeCloseTo(hall.to, 6)
  expect(corridorBoards).not.toContain(arcadePaving)
  const area = (pieces: ReadonlyArray<typeof arcadePaving>) => pieces.reduce((sum, piece) => sum + polygonArea(piece), 0)
  expect(area([...corridorBoards, arcadePaving]) + lodgeThreshold.size[0] * lodgeThreshold.size[1]).toBeCloseTo(area(corridorPassage.floors), 6)
  const room = slopGallery.room('corridor')
  for (const z of [hall.from - 0.05, hall.from + 0.05, center[1], hall.to - 0.05, hall.to + 0.05]) {
    expect(room.groundSurface([hall.x, hall.floor, z])).toBe(z > hall.from && z < hall.to ? 'stone' : 'hollow')
  }
  const [x, z] = corridorLanding.path[1]
  expect(room.groundSurface([x, corridorLanding.floorY, z])).toBe('hollow')
})
test('each plaster bay is closed from below along both intersecting barrels and the creases where they meet', () => {
  const bvh = new MeshBVH(geometry.parts.vault, {indirect: true})
  const up = new Vector3(0, 1, 0)
  for (const {center, halfLength} of hall.bays) {
    for (const dx of [-0.95, -0.61, -0.12, 0.02, 0.32, 0.88]) {
      for (const dz of [-0.999, -Math.abs(dx), -0.13, 0.01, Math.abs(dx), 0.999]) {
        const origin = new Vector3(hall.x + dx * hall.radius, hall.floor, center + dz * halfLength)
        const hit = bvh.raycastFirst(new Ray(origin, up), FrontSide)!
        const y = hall.spring + (hall.crown - hall.spring) * Math.sqrt(1 - Math.min(dx ** 2, dz ** 2))
        // The chord stays below the ellipse. Even up near a spring it is within 5 mm of the curved soffit.
        expect(hit.point.y).toBeLessThan(y + 0.00001)
        expect(hit.point.y).toBeGreaterThan(y - 0.005)
        expect(hit.normal!.y).toBeLessThan(0)
      }
    }
  }
})
test('each pair of fanlights gets its own cartoon, except for the amber transom around the Lodge view', () => {
  const bvh = new MeshBVH(geometry.parts.glass, {indirect: true})
  const plates = new Set<number>
  for (const {center, halfLength, index} of hall.bays) {
    for (const side of [-1, 1]) {
      const view = (y: number) => bvh.raycastFirst(new Ray(new Vector3(hall.x, y, center), new Vector3(side, 0, 0)), FrontSide)
      const clear = side > 0 && Math.abs(center - lodgeWindow.z) < halfLength
      if (clear) {
        expect(view((lodgeWindow.bottom + lodgeWindow.top) / 2)).toBeNull()
      }
      const uv = view(clear ? lodgeWindow.top + 0.2 : hall.floor + 1.6)!.uv!
      const plate = Math.floor(uv.x * columns) + columns * Math.floor((1 - uv.y) * rows)
      expect(plate).toBe(clear ? transomIndex : index)
      plates.add(plate)
    }
  }
  expect(plates.size).toBe(hall.bays.length + 1)
})
