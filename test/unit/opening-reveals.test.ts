import type {LiningFor} from '../../src/lib/gallery/openingReveals.ts'
import type {Wall} from '../../src/lib/placement/wallGeometry.ts'
import type {BufferGeometry} from 'three/webgpu'

import {expect, test} from 'bun:test'

import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import {architectureGeometry} from '../../src/lib/gallery/architecture.ts'
import {openingCasingFronts, openingPlinth, wallFace} from '../../src/lib/gallery/architectureDimensions.ts'
import withOpeningReveals, {pairedLinings} from '../../src/lib/gallery/openingReveals.ts'
import {wallPosition} from '../../src/lib/placement/wallGeometry.ts'

const wall: Wall = {
  room: 'study',
  id: 'study-front',
  width: 10,
  height: 5,
  rotation: 0,
  center: [0, 0, 0],
  holes: [
    {
      name: 'door',
      profile: 'arch',
      height: 3,
      width: 2,
      u: -3,
    },
    {
      name: 'light',
      profile: 'rectangle',
      height: 3,
      width: 2,
      u: 0,
      bottom: 1,
    },
    {
      name: 'other',
      profile: 'arch',
      height: 3,
      width: 2,
      u: 3,
    },
  ],
}
/** Only the visible range, not the back of the trim against the wall. */
function area(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position')
  const {start, count} = geometry.drawRange
  const end = Math.min(start + count, geometry.index!.count)
  const a = new Vector3
  const b = new Vector3
  const c = new Vector3
  let sum = 0
  for (let i = start; i < end; i += 3) {
    a.fromBufferAttribute(position, geometry.index!.getX(i))
    b.fromBufferAttribute(position, geometry.index!.getX(i + 1))
    c.fromBufferAttribute(position, geometry.index!.getX(i + 2))
    const size = b.sub(a).cross(c.sub(a)).length() / 2
    expect(size).toBeGreaterThan(0)
    sum += size
  }
  return sum
}
const finishes = {
  surface: 'wall',
  trim: 'frame',
}
const paint = (name: string) => new MeshBasicMaterial({name})
/** Probe both meshes together. A gap or a second visible surface is a failure even if we got the right finish. */
function probe(target: Wall, lining: LiningFor<string>) {
  const {surface, trim: [trim]} = architectureGeometry(target)
  const parts = [withOpeningReveals(surface, target, 'surface', finishes, lining), withOpeningReveals(trim, target, 'trim', finishes, lining)]
  const meshes = parts.map(({geometry, material}) => new Mesh(geometry, Array.isArray(material) ? material.map(paint) : paint(material)))
  return {
    parts,
    finish(x: number, y: number, depth: number, direction = new Vector3(1, 0, 0), reach = 1.5) {
      const ray = new Raycaster(new Vector3(x, y, depth), direction, 0, reach)
      const hits = ray.intersectObjects(meshes)
      expect(hits.length).toBe(1)
      const [hit] = hits
      const {material} = hit.object as Mesh
      return (Array.isArray(material) ? material[hit.face!.materialIndex] : material).name
    },
    [Symbol.dispose]() {
      for (const mesh of meshes) {
        if (mesh.geometry !== surface && mesh.geometry !== trim) {
          mesh.geometry.dispose()
        }
        for (const material of [mesh.material].flat()) {
          material.dispose()
        }
      }
    },
  }
}
test('a door, a window and an unlined arch can share one wall without sharing their linings or recoloring the surrounds', () => {
  const {surface, trim: [trim]} = architectureGeometry(wall)
  const original = [...trim.index!.array]
  const range = {...trim.drawRange}
  using lined = probe(wall, (_, hole) => {
    if (hole.name === 'door') {
      return {
        material: 'stone',
        edge: {
          material: 'walnut',
          share: 0.2,
        },
      }
    }
    return hole.name === 'light' ? {
      material: 'marble',
      edge: {
        material: 'brass',
        share: 0.8,
      },
    } : undefined
  })
  const [face, frame] = lined.parts
  expect(face.geometry).not.toBe(surface)
  expect(frame.geometry).not.toBe(trim)
  expect(area(face.geometry)).toBeCloseTo(area(surface), 6)
  expect(area(frame.geometry)).toBeCloseTo(area(trim), 6)
  expect(face.material).toHaveLength(4)
  expect(frame.material).toHaveLength(4)
  const jamb = openingCasingFronts.classic
  for (const [y, front] of [[0.19, openingPlinth.front], [1.01, jamb]]) {
    for (const side of [-1, 1]) {
      expect(lined.finish(-3, y, front * 0.8 + side * 0.001)).toBe(side < 0 ? 'stone' : 'walnut')
    }
  }
  for (const z of [0.2 * jamb - 0.001, 0.2 * jamb + 0.001, 0.18]) {
    const expected = z < 0.2 * jamb ? 'marble' : 'brass'
    expect(lined.finish(0, 1.8, z)).toBe(expected)
    expect(lined.finish(0.2, 1.8, z, new Vector3(0, -1, 0))).toBe(expected)
    expect(lined.finish(0.2, 1.8, z, new Vector3(0, 1, 0))).toBe(expected)
    expect(lined.finish(3, 1.4, z)).toBe(z < wallFace ? 'wall' : 'frame')
  }
  expect(lined.finish(-1.92, 1.5, 1, new Vector3(0, 0, -1), 0.8)).toBe('frame')
  expect(lined.finish(0.2, 0.52, 1, new Vector3(0, 0, -1))).toBe('wall')
  expect([...trim.index!.array]).toEqual(original)
  expect(trim.drawRange).toEqual(range)
})
test('a seam can pass from the surface into the casing just at the plinth, while equal and absent finishes reuse the cached part', () => {
  const reach = 0.35
  const {surface, trim: [trim]} = architectureGeometry(wall)
  using lined = probe(wall, () => ({
    material: 'stone',
    edge: {
      material: 'wood',
      share: 1 - reach,
    },
  }))
  for (const z of [wallFace - 0.002, wallFace + 0.002]) {
    expect(lined.finish(-3, openingPlinth.height - 0.001, z)).toBe('stone')
    expect(lined.finish(-3, openingPlinth.height + 0.001, z)).toBe('wood')
  }
  using unchanged = probe(wall, (_, hole) => (hole.name === 'door' ? {
    material: 'wall',
    edge: 'casing',
  } : undefined))
  expect(unchanged.parts[0].geometry).toBe(surface)
  expect(unchanged.parts[1].geometry).toBe(trim)
})
test('either side may own the seam and the split moves through the center without a third finish', () => {
  for (const share of [0, 0.1, 0.34, 0.5, 0.66, 0.9, 1]) {
    const pair = pairedLinings('stone', 'timber', share)
    for (const [side, finish] of pair.entries()) {
      using lined = probe(wall, () => finish)
      for (const depth of [0.011, 0.11, 0.19, 0.269]) {
        const fraction = (1 + (side ? 1 : -1) * depth / openingCasingFronts.classic) / 2
        expect(lined.finish(-3, 1.82, depth)).toBe(fraction < 1 - share ? 'stone' : 'timber')
      }
    }
  }
  for (const share of [Number.NaN, -0.01, 1.01]) {
    expect(() => pairedLinings('a', 'b', share)).toThrow(RangeError)
    expect(() => withOpeningReveals(architectureGeometry(wall).surface, wall, 'surface', finishes, () => ({
      material: 'a',
      edge: {
        material: 'b',
        share,
      },
    }))).toThrow(RangeError)
  }
})
test('the same split follows a plain window round a bend in either direction and up a slope', () => {
  const front = openingCasingFronts.plain
  for (const shape of [{curveRadius: 8}, {curveRadius: -10}, {slope: 0.45}]) {
    const target: Wall = {
      ...wall,
      ...shape,
      trimStyle: 'plain',
    }
    using lined = probe(target, (_, hole) => (hole.name === 'light' ? {
      material: 'wood',
      edge: {
        material: 'brass',
        share: 0.25,
      },
    } : undefined))
    const angle = target.curveRadius ? 1 / target.curveRadius : 0
    const direction = new Vector3(Math.cos(angle), 0, Math.sin(angle))
    for (const offset of [-0.001, 0.001]) {
      const [x, y, z] = wallPosition(target, 1, 2 + (target.slope ?? 0), front * 0.75 + offset)
      expect(lined.finish(x - direction.x * 0.1, y, z - direction.z * 0.1, direction, 0.2)).toBe(offset < 0 ? 'wood' : 'brass')
    }
  }
})
