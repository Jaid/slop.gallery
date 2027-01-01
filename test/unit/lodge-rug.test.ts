import {afterAll, describe, expect, test} from 'bun:test'

import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import lodgeInterior from '../../src/lib/gallery/lodgeInterior/layout.ts'
import RugGeometry from '../../src/lib/gallery/lodgeInterior/RugGeometry.ts'
import {collapsedTriangles} from './fixtures/geometry.ts'

const {fireplace: {hearth}, rug, walkwayEdge} = lodgeInterior
describe('the Lodge’s rug', () => {
  const geometry = new RugGeometry
  const material = new MeshBasicMaterial
  afterAll(() => {
    geometry.dispose()
    material.dispose()
  })
  const [width, depth] = rug.size
  test('lies on the floor between the walkway and the hearth, only its fringe reaching past its sides', () => {
    for (const attribute of Object.values(geometry.attributes)) {
      expect(attribute.array.every(Number.isFinite)).toBe(true)
    }
    expect(collapsedTriangles(geometry)).toBe(0)
    geometry.computeBoundingBox()
    const {min, max} = geometry.boundingBox!
    expect(min.y).toBeCloseTo(0, 6)
    expect(max.y).toBeCloseTo(rug.thickness, 6)
    expect(min.z + rug.position[2]).toBeGreaterThan(walkwayEdge)
    expect(max.z + rug.position[2]).toBeLessThan(hearth.z - hearth.size[2] / 2)
    for (const reach of [-min.x, max.x]) {
      expect(reach).toBeGreaterThan(width / 2 + 0.05)
      expect(reach).toBeLessThan(width / 2 + 0.1)
    }
    expect(Math.max(-min.z, max.z)).toBeLessThanOrEqual(depth / 2)
  })
  test('is flat and closed under a step anywhere but on its rolled edge', () => {
    const mesh = new Mesh(geometry, material)
    const down = new Vector3(0, -1, 0)
    for (let x = -width / 2 + 0.03; x < width / 2 - 0.03; x += 0.137) {
      for (let z = -depth / 2 + 0.03; z < depth / 2 - 0.03; z += 0.119) {
        const hits = new Raycaster(new Vector3(x, 1, z), down).intersectObject(mesh)
        expect(hits[0].point.y).toBeCloseTo(rug.thickness, 6)
      }
    }
  })
  test('closes its fringe into one band from afar, whose neighboring bundles meet, and leaves the cloth where it is', () => {
    const position = geometry.getAttribute('position')
    const gathered = geometry.getAttribute('gathered')
    const binding = geometry.getAttribute('binding')
    const ends = [-1, 1].map(() => new Set<number>)
    for (let i = 0; i < position.count; i++) {
      if (!binding.getZ(i)) {
        expect(gathered.getX(i)).toBe(position.getX(i))
        expect(gathered.getY(i)).toBe(position.getZ(i))
        continue
      }
      // Both outer edges of every bundle at its knot
      if (Math.abs(binding.getX(i) - 0.014) < 1e-6) {
        ends[Number(position.getX(i) > 0)].add(Math.round(gathered.getY(i) * 1e5))
      }
    }
    for (const places of ends) {
      const sorted = [...places].toSorted((a, b) => a - b)
      // 144 bundles share their edges but for rounding, so about 145 places remain, evenly apart.
      const distinct = sorted.filter((place, i) => !i || place - sorted[i - 1] > 3)
      expect(distinct).toHaveLength(145)
    }
  })
})
