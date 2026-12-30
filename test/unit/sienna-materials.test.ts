import {describe, expect, test} from 'bun:test'

import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import {baseboardCapFront, defaultBaseboardHeight, wallFace, wallOpeningTrim} from '../../src/lib/gallery/architectureDimensions.ts'
import {lodgeFloorboards, lodgeFloorOil} from '../../src/lib/gallery/lodge.ts'
import {siennaCeilingBoards, siennaRugSize, siennaRugThickness} from '../../src/lib/gallery/sienna.ts'
import WainscotGeometry from '../../src/lib/gallery/sienna/WainscotGeometry.ts'
import DamaskWallpaperMaterial, {damaskCoverage} from '../../src/lib/materials/DamaskWallpaperMaterial.ts'
import PlankFloorMaterial from '../../src/lib/materials/PlankFloorMaterial.ts'
import {createBoards, createJoinery, siennaFloorboards} from '../../src/lib/materials/woods.ts'
import {wallPosition} from '../../src/lib/placement/wallGeometry.ts'
import CarpetGeometry from '../../src/rooms/sienna/carpet/CarpetGeometry.ts'
import garden from '../../src/rooms/sienna/carpet/Isfahan.ts'
import walls, {rooms} from './fixtures/gallery.ts'
import {collapsedTriangles} from './fixtures/geometry.ts'

const sienna = rooms.find(room => room.id === 'sienna')!
const siennaWalls = walls.filter(wall => wall.room === 'sienna')
describe('the Sienna’s wainscot', () => {
  test('the walnut covers every run from baseboard to chair rail, right up to each casing, even on the narrow piers', () => {
    const material = new MeshBasicMaterial
    for (const wall of siennaWalls) {
      const geometry = new WainscotGeometry([wall])
      try {
        const meshes = [geometry.frame, geometry.fields, geometry.brass].map(part => new Mesh(part, material))
        const ray = new Raycaster(new Vector3, new Vector3(-Math.sin(wall.rotation), 0, -Math.cos(wall.rotation)), 0, 1 - wallFace)
        const hit = (u: number, y: number) => {
          ray.ray.origin.set(...wallPosition(wall, u, y, 1))
          return ray.intersectObjects(meshes)[0]
        }
        const bottom = wall.baseboardHeight ?? defaultBaseboardHeight
        const hole = wall.holes?.[0]
        for (const y of [bottom + 0.001, 0.341, 0.8, 1.24, 1.35, 1.399]) {
          // At a right angle the cut runs in as far as the stile or chair rail stands out at this height.
          const depth = 1 - hit(baseboardCapFront - wall.width / 2, y).distance
          const corner = wall.width / 2 - depth
          const spans = hole ? [[-corner, hole.u - hole.width / 2 - wallOpeningTrim], [hole.u + hole.width / 2 + wallOpeningTrim, corner]] : [[-corner, corner]]
          for (const [left, right] of spans) {
            // A millimeter either side of each miter or casing, and across the paneling between them.
            expect(hit(left - 0.001, y)).toBeUndefined()
            expect(hit(right + 0.001, y)).toBeUndefined()
            expect(hit(left + 0.001, y)).toBeDefined()
            expect(hit(right - 0.001, y)).toBeDefined()
            for (let u = left + 0.1; u < right; u += 0.2) {
              expect(hit(u, y)).toBeDefined()
            }
          }
        }
        expect(geometry.frame.boundingBox!.min.y).toBeCloseTo(bottom, 6)
        expect(geometry.frame.boundingBox!.max.y).toBeCloseTo(1.4, 6)
      } finally {
        geometry.dispose()
      }
    }
    material.dispose()
  })
  test('the frames and fields keep their own grain through batching, with no collapsed moldings', () => {
    const geometry = new WainscotGeometry(siennaWalls)
    try {
      for (const part of [geometry.frame, geometry.fields, geometry.brass]) {
        expect(collapsedTriangles(part)).toBe(0)
        expect(part.getAttribute('position').count).toBeGreaterThan(0)
      }
      for (const wood of [geometry.frame, geometry.fields]) {
        const grain = wood.getAttribute('woodGrain')
        expect(grain.count).toBe(wood.getAttribute('position').count)
        const pieces = new Set(Array.from({length: grain.count}, (_, i) => grain.getZ(i)))
        expect(pieces.size).toBeGreaterThan(siennaWalls.length)
      }
    } finally {
      geometry.dispose()
    }
  })
})
describe('the Sienna’s floor', () => {
  test('the varnish is glossier than the matte fast stand-in, but never a mirror', () => {
    const heavy = new PlankFloorMaterial(siennaFloorboards, true)
    const fast = new PlankFloorMaterial(siennaFloorboards, false)
    try {
      expect(heavy.roughness).toBeLessThan(fast.roughness)
      expect(heavy.roughness).toBeGreaterThan(0.3)
    } finally {
      heavy.dispose()
      fast.dispose()
    }
  })
  test('rejects boards without a size', () => {
    for (const layout of [{
      ...siennaFloorboards.layout,
      width: 0,
    }, {
      ...siennaFloorboards.layout,
      length: [2, 1] as const,
    }, {
      ...siennaFloorboards.layout,
      length: [Number.NaN, 2] as const,
    }]) {
      expect(() => new PlankFloorMaterial({
        ...siennaFloorboards,
        layout,
      }, false)).toThrow(RangeError)
    }
  })
  test('the Sienna’s boards are straighter-grained than the Lodge’s rustic ones, and the shared board shader serves both, floors and ceilings alike', () => {
    expect(siennaFloorboards.timber.meander).toBeLessThan(lodgeFloorboards.timber.meander!)
    const floor = new PlankFloorMaterial(lodgeFloorboards, false, lodgeFloorOil)
    const ceiling = createBoards(siennaCeilingBoards, {roughness: 0.7})
    try {
      expect(floor.colorNode).not.toBeNull()
      expect(floor.normalNode).not.toBeNull()
      expect(ceiling.colorNode).toBe(floor.colorNode)
      expect(ceiling.roughnessNode).toBe(floor.roughnessNode)
    } finally {
      floor.dispose()
      ceiling.dispose()
    }
  })
})
describe('the Sienna’s damask', () => {
  test('builds a gilded print on matte silk', () => {
    const damask = new DamaskWallpaperMaterial
    try {
      expect(damask.colorNode).not.toBeNull()
      expect(damask.metalnessNode).not.toBeNull()
      expect(damask.roughnessNode).not.toBeNull()
      expect(damask.normalNode).not.toBeNull()
      expect(damask.map).toBeNull()
    } finally {
      damask.dispose()
    }
    expect(damaskCoverage).toBeGreaterThan(0.1)
    expect(damaskCoverage).toBeLessThan(0.5)
  })
  test('rejects a repeat without a size', () => {
    for (const options of [{repeat: [0, 1] as const}, {repeat: [1, Number.NaN] as const}, {scale: -1}]) {
      expect(() => new DamaskWallpaperMaterial(options)).toThrow(RangeError)
    }
  })
})
describe('the Sienna’s rug', () => {
  test('lies flat inside the room and leaves boards bare round it', () => {
    const [width, depth] = siennaRugSize
    expect(width).toBeLessThan(sienna.size[0])
    expect(depth).toBeLessThan(sienna.size[1])
    expect(siennaRugThickness).toBeGreaterThan(0)
    expect(siennaRugThickness).toBeLessThanOrEqual(0.02)
  })
  test('is one closed roll of wool with tassels at both ends', () => {
    const carpet = new CarpetGeometry(garden)
    try {
      for (const attribute of Object.values(carpet.attributes)) {
        expect(attribute.array.every(Number.isFinite)).toBe(true)
      }
      carpet.computeBoundingBox()
      const {min, max} = carpet.boundingBox!
      const [width, depth] = siennaRugSize
      expect(max.x - min.x).toBeCloseTo(width, 1)
      expect(max.z).toBeWithin(depth / 2 + 0.05, depth / 2 + 0.3)
      expect(min.z).toBeWithin(-depth / 2 - 0.3, -depth / 2 - 0.05)
      expect(min.y).toBeGreaterThanOrEqual(0)
      expect(max.y).toBeLessThan(0.03)
    } finally {
      carpet.dispose()
    }
  })
})
test('joinery wood shares one graph whichever axis its grain runs along', () => {
  const woods = (['x', 'z'] as const).map(axis => createJoinery(axis))
  try {
    for (const wood of woods) {
      expect(wood.colorNode).toBe(woods[0].colorNode)
      expect(wood.roughnessNode).not.toBeNull()
      expect(wood.normalNode).not.toBeNull()
      expect(wood.metalness).toBe(0)
    }
    expect(woods.map(wood => wood.wood.axis.toArray())).toEqual([[1, 0, 0, 0], [0, 0, 1, 0]])
  } finally {
    for (const wood of woods) {
      wood.dispose()
    }
  }
})
