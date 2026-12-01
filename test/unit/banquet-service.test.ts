import {describe, expect, test} from 'bun:test'

import {Mesh, Raycaster, Vector3} from 'three/webgpu'

import {banquet, banquetPlate, banquetSettings, banquetTable} from '../../src/lib/gallery/banquet.ts'
import {pumpkin} from '../../src/lib/gallery/curios/index.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import BanquetServiceModel from '../../src/rooms/banquet/service/BanquetServiceModel.ts'

const {radius, wellHeight, wellRadius} = banquetPlate
const down = new Vector3(0, -1, 0)
const up = new Vector3(0, 1, 0)
describe('the Banquet service', () => {
  test('has five separate plates entirely on the tabletop, one under the original pumpkin', () => {
    const centers = Object.values(banquetSettings)
    expect(centers).toHaveLength(5)
    for (const [i, [x, z]] of centers.entries()) {
      expect(Math.abs(x) + radius).toBeLessThan(banquetTable.width / 2)
      expect(Math.abs(z) + radius).toBeLessThan(banquetTable.length / 2)
      for (const [otherX, otherZ] of centers.slice(i + 1)) {
        expect(Math.hypot(x - otherX, z - otherZ)).toBeGreaterThan(2 * radius)
      }
    }
    const [x, z] = banquetSettings.pumpkin
    expect(pumpkin.position[0]).toBe(banquet.center[0] + x)
    expect(pumpkin.position[2]).toBe(banquet.center[1] + z)
    expect(pumpkin.position[1] - (banquetTable.height + wellHeight)).toBeWithin(0, 0.005)
  })
  test('the four other plates each hold their own serving, with the pearl in just one shell', () => {
    const model = new BanquetServiceModel(1)
    try {
      expect(Object.fromEntries(model.servings.map(({id, pieces}) => [id, pieces.map(piece => piece.name)]))).toEqual({
        honeycomb: ['cut-honeycomb', 'golden-pear', 'blushed-pear'],
        oysters: ['pearl-oyster', 'fluted-oyster', 'cupped-oyster'],
        spaghetti: ['spaghetti-and-meatballs'],
        swan: ['swan-cream-puff'],
      })
      const shells = model.servings.find(({id}) => id === 'oysters')!.pieces
      expect(shells.map(({parts}) => parts.filter(part => part.material === 'pearl').length)).toEqual([1, 0, 0])
    } finally {
      model.dispose()
    }
  })
  for (const [quality, profile] of Object.entries(graphicsProfiles)) {
    test(`${quality}: every complete piece fits both its well and its triangle budget`, () => {
      const budget = quality === 'cinematic' ? 8192 : 2048
      const model = new BanquetServiceModel(profile.curveDetail)
      const curio = pumpkin.createModel(profile.curveDetail)
      try {
        const plate = new Mesh(model.plate, model.materials.porcelain)
        const probe = new Raycaster(new Vector3(0, 1, 0), down)
        const surfaceY = (x: number, z: number) => {
          probe.ray.origin.set(x, 1, z)
          return probe.intersectObject(plate)[0].point.y
        }
        expect(surfaceY(0, 0)).toBeCloseTo(wellHeight, 7)
        expect(surfaceY(radius - 0.012, 0)).toBeGreaterThan(wellHeight + 0.01)
        model.plate.computeBoundingBox()
        const rimHeight = model.plate.boundingBox!.max.y - wellHeight
        expect(model.plate.boundingBox!.min.y).toBeCloseTo(0, 7)
        expect(curio.parts.reduce((sum, {geometry}) => sum + triangleCount(geometry), 0)).toBeLessThanOrEqual(budget)
        for (const {pieces} of model.servings) {
          for (const {name, parts, position, turn = 0} of pieces) {
            // Count all submeshes together, including the pearl, the swan’s eyes, every strand and garnish, but not the china.
            const triangles = parts.reduce((sum, {geometry}) => sum + triangleCount(geometry), 0)
            expect(triangles, name).toBeGreaterThan(0)
            expect(triangles, name).toBeLessThanOrEqual(budget)
            const offset = new Vector3(...position ?? [0, 0, 0])
            const vertex = new Vector3
            let lowest = Infinity
            let widest = 0
            for (const {geometry} of parts) {
              const vertices = geometry.getAttribute('position')
              for (const attribute of Object.values(geometry.attributes)) {
                expect(attribute.count, name).toBe(vertices.count)
                expect(attribute.array.every(Number.isFinite), name).toBe(true)
              }
              for (let i = 0; i < vertices.count; i++) {
                vertex.fromBufferAttribute(vertices, i).applyAxisAngle(up, turn).add(offset)
                const r = Math.hypot(vertex.x, vertex.z)
                lowest = Math.min(lowest, vertex.y)
                widest = Math.max(widest, r)
                if (r > wellRadius - 0.001 && vertex.y < rimHeight) {
                  expect(vertex.y + wellHeight + 1e-6, name).toBeGreaterThan(surfaceY(vertex.x, vertex.z))
                }
              }
            }
            expect(lowest, name).toBeCloseTo(0, 5)
            expect(widest, name).toBeLessThan(radius)
          }
        }
      } finally {
        curio.dispose()
        model.dispose()
      }
    })
  }
})
