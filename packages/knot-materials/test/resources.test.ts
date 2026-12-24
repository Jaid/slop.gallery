import {expect, test} from 'bun:test'

import {defaultKnotSegments} from '../src/geometry.ts'
import KnotResources from '../src/KnotResources.ts'

const plain = {segments: defaultKnotSegments}
const fine = {
  segments: {
    along: 256,
    around: 64,
  },
}
const relief = {displacement: 0.085}
test('shares geometry by displacement bound and density and keeps one tight collider surface', () => {
  const resources = new KnotResources
  try {
    const base = resources.geometryOf({}, plain)
    const raised = resources.geometryOf(relief, plain)
    const raisedFine = resources.geometryOf(relief, fine)
    expect(resources.geometryOf({}, plain)).toBe(base)
    expect(resources.geometryOf({...relief}, {segments: 8192})).toBe(raised)
    expect(resources.geometryOf(relief, {segments: {...fine.segments}})).toBe(raisedFine)
    const geometries = new Set([base, resources.geometryOf({}, fine), raised, raisedFine])
    expect(geometries.size).toBe(4)
    expect(base.getAttribute('position').array).toEqual(raised.getAttribute('position').array)
    expect(raisedFine.getIndex()!.count).toBe(raised.getIndex()!.count * 2)
    expect([...resources.colliderVertices]).toEqual([...base.getAttribute('position').array])
    base.computeBoundingSphere()
    expect(raised.boundingSphere!.radius - base.boundingSphere!.radius).toBeCloseTo(relief.displacement, 8)
    for (const axis of ['x', 'y', 'z'] as const) {
      expect(base.boundingBox!.min[axis] - raised.boundingBox!.min[axis]).toBeCloseTo(relief.displacement, 8)
      expect(raised.boundingBox!.max[axis] - base.boundingBox!.max[axis]).toBeCloseTo(relief.displacement, 8)
    }
  } finally {
    resources.dispose()
  }
})
test('disposes each shared geometry resource once', () => {
  const resources = new KnotResources
  const geometries = new Set([plain, fine].flatMap(material => [{}, relief, {...relief}].map(entry => resources.geometryOf(entry, material))))
  expect(geometries.size).toBe(4)
  let disposals = 0
  for (const geometry of geometries) {
    geometry.addEventListener('dispose', () => disposals++)
  }
  resources.dispose()
  expect(disposals).toBe(geometries.size)
})
