import type {Mesh} from '../src/main.ts'
import type {Vec3} from 'math'

import {describe, expect, test} from 'bun:test'

import BlobRock, {presets} from '../src/main.ts'

const doubled = ([x, y, z]: Vec3): Vec3 => [2 * x, 2 * y, 2 * z]
/** Every edge of the reduced surface must occur once in each direction. */
function checkMesh({positions, normals, indices}: Mesh, budget: number) {
  expect(indices.length % 3).toBe(0)
  expect(indices.length / 3).toBeWithin(4, budget + 1)
  expect(positions.length).toBe(normals.length)
  expect(positions.every(Number.isFinite)).toBe(true)
  const count = positions.length / 3
  const edges = new Set<number>
  let lowest = Infinity
  let normalError = 0
  for (let i = 0; i < positions.length; i += 3) {
    lowest = Math.min(lowest, positions[i + 1])
    normalError = Math.max(normalError, Math.abs(1 - Math.hypot(normals[i], normals[i + 1], normals[i + 2])))
  }
  expect(lowest).toBeCloseTo(0, 4)
  expect(normalError).toBeLessThan(1e-5)
  expect(indices.every(index => index < count)).toBe(true)
  for (let i = 0; i < indices.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      edges.add(indices[i + k] * count + indices[i + (k + 1) % 3])
    }
  }
  expect(edges.size).toBe(indices.length)
  expect(edges.values().every(key => edges.has(key % count * count + Math.floor(key / count)))).toBe(true)
}
describe('BlobRock', () => {
  for (const [preset, controls] of Object.entries(presets)) {
    test(`${preset}: a closed surface from the same seed and shape`, () => {
      const rock = new BlobRock({
        seed: 42,
        preset: preset as keyof typeof presets,
      })
      const other = new BlobRock({
        seed: 42,
        ...controls,
      })
      const mesh = rock.getMesh()
      checkMesh(mesh, 2048)
      expect(mesh).toEqual(other.getMesh())
      expect(rock.getCollider()).toEqual(other.getCollider())
    })
  }
  test('narrow seams do not collapse into coincident faces', () => {
    const rock = new BlobRock({
      seed: 0,
      blobs: 16,
      spread: 100,
      fusion: 0,
      noise: 100,
      facets: 0,
      flatten: 100,
    })
    checkMesh(rock.getMesh(), 2048)
    checkMesh(rock.getMesh({budget: 4096}), 4096)
  })
  test('the mesh can be transferred and rebuilt at another budget without changing the solid', () => {
    const rock = new BlobRock({seed: 0})
    const collider = rock.getCollider()
    const coarse = rock.getMesh({budget: 512})
    expect(coarse.indices).toBeInstanceOf(Uint16Array)
    checkMesh(coarse, 512)
    const transferred = structuredClone(coarse, {transfer: [coarse.positions.buffer, coarse.normals.buffer, coarse.indices.buffer]})
    const fine = rock.getMesh({budget: 131_072})
    checkMesh(fine, 131_072)
    expect(fine.indices).toBeInstanceOf(Uint32Array)
    expect(fine.indices.some(index => index > 65_535)).toBe(true)
    expect(rock.getCollider()).toEqual(collider)
    expect(rock.getMesh({budget: 512})).toEqual(transferred)
  }, 30_000)
  test('size, volume and the individual rounded boxes scale together', () => {
    const options = {
      seed: 'shale',
      id: ['field', 12],
      blobs: 16,
      facets: 85,
    }
    const small = new BlobRock(options)
    const large = new BlobRock({
      ...options,
      length: 2,
    })
    expect(Math.max(...small.size)).toBeCloseTo(1, 8)
    expect(large.size).toEqual(doubled(small.size))
    expect(large.volume).toBeCloseTo(small.volume * 8, 8)
    const {shapes} = small.getCollider()
    const scaled = large.getCollider().shapes
    expect(shapes.length).toBeWithin(2, 17)
    expect(scaled).toHaveLength(shapes.length)
    for (const [i, shape] of shapes.entries()) {
      expect(scaled[i].position).toEqual(doubled(shape.position))
      expect(scaled[i].size).toEqual(doubled(shape.size))
      expect(scaled[i].rotation).toEqual(shape.rotation)
      expect(scaled[i].border).toBe(shape.border * 2)
      expect(shape.weight).toBeGreaterThan(0)
    }
    const neighbor = new BlobRock({
      ...options,
      id: ['field', 13],
    })
    expect(neighbor.getCollider()).not.toEqual(small.getCollider())
  })
  test('one blob produces one collider and clearance does not affect the mesh', () => {
    const rock = new BlobRock({
      seed: 1,
      blobs: 1,
      noise: 0,
      facets: 0,
    })
    const mesh = rock.getMesh()
    const {shapes, centerOfMass} = rock.getCollider({clearance: 0.05})
    expect(shapes).toHaveLength(1)
    expect(centerOfMass[1] - shapes[0].size[1] / 2).toBeCloseTo(0.05, 8)
    expect(rock.getMesh()).toEqual(mesh)
  })
  test('invalid settings fail before allocation', () => {
    for (const options of [{length: 0}, {noise: NaN}, {spread: 101}, {blobs: 0}, {blobs: 2.5}, {blobs: 17}]) {
      expect(() => new BlobRock({
        seed: 7,
        ...options,
      })).toThrow(RangeError)
    }
    const rock = new BlobRock({seed: 7})
    for (const budget of [3, 10.1, Infinity]) {
      expect(() => rock.getMesh({budget})).toThrow(RangeError)
    }
    expect(() => rock.getCollider({clearance: 2})).toThrow(RangeError)
  })
})
