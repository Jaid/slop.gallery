import {afterAll, expect, test} from 'bun:test'

import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import corridor, {corridorHall, corridorStraightFloor} from '../../src/lib/gallery/corridor.ts'
import CorridorHallGeometry from '../../src/lib/gallery/corridor/CorridorHallGeometry.ts'
import HallMaterials from '../../src/lib/gallery/corridor/HallMaterials.ts'
import {polygonBounds} from '../../src/lib/gallery/floorPolygons.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {IndoorLightsNode} from '../../src/lib/materials/lights/index.ts'

const hall = new CorridorHallGeometry
const material = new MeshBasicMaterial
const ribs = new Mesh(hall.ribs, material)
const boards = new Mesh(hall.shell, material)
const {north, south, bays} = corridorHall
const up = new Vector3(0, 1, 0)
afterAll(() => {
  hall.dispose()
  material.dispose()
})
test('the forked frame and parquet end at the cuts across the straight hall, not inside either elbow', () => {
  const {center, size} = polygonBounds(corridorStraightFloor)
  expect(center[0]).toBe(corridor.center[0])
  expect(size[0]).toBeCloseTo(corridor.size[0])
  expect(center[1] - size[1] / 2).toBeCloseTo(north)
  expect(center[1] + size[1] / 2).toBeCloseTo(south)
  for (const part of [hall.shell, hall.ribs]) {
    const {min, max} = part.boundingBox!
    expect(min.z).toBeCloseTo(north, 4)
    expect(max.z).toBeCloseTo(south, 4)
  }
  expect(triangleCount(hall.ribs) + triangleCount(hall.shell)).toBeLessThan(32_768)
  for (const name of ['woodGrain', 'color']) {
    expect(hall.ribs.getAttribute(name).count).toBe(hall.ribs.getAttribute('position').count)
  }
})
test('four separate crooks cross each bay above head height with open boarding between them', () => {
  for (const bay of bays) {
    for (const side of [-1, 1]) {
      const x = corridor.center[0] + side * corridor.size[0] / 4
      const upward = (z: number) => new Raycaster(new Vector3(x, corridor.floorY, z), up)
      // Above each quarter of the bay a crook, with air behind it. Midway between them there is only the roof.
      for (const end of [bay.north, bay.south]) {
        const ray = upward((bay.ridgeZ + end) / 2)
        const [crook] = ray.intersectObject(ribs)
        const [roof] = ray.intersectObject(boards)
        expect(crook.distance).toBeGreaterThan(2.4)
        expect(roof.distance - crook.distance).toBeGreaterThan(0.1)
      }
      const open = upward(bay.ridgeZ)
      expect(open.intersectObject(ribs)).toHaveLength(0)
      expect(open.intersectObject(boards)[0].distance).toBeGreaterThan(2.8)
    }
  }
})
test('the hall’s wood finishes use indoor lights and no private environment', () => {
  const materials = new HallMaterials
  try {
    for (const part of [materials.boarding, materials.floor, materials.oak]) {
      expect(part.lightsNode).toBeInstanceOf(IndoorLightsNode)
      expect(part.colorNode).not.toBeNull()
      expect(part.envMap).toBeNull()
    }
    expect(materials.oak.vertexColors).toBe(true)
  } finally {
    materials.dispose()
  }
})
