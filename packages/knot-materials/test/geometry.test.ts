import {expect, test} from 'bun:test'

import {createKnotGeometry, defaultKnotSegments, KnotGeometries, knotGeometryArgs, splitKnotSegments} from '../src/geometry.ts'

test('a number of cells is spread over the tube in proportion to it', () => {
  expect(splitKnotSegments(defaultKnotSegments)).toEqual({
    along: 256,
    around: 32,
  })
  expect(splitKnotSegments(32_768)).toEqual({
    along: 512,
    around: 64,
  })
  for (const cells of [128, 1000, 16_384, 50_000, 262_144]) {
    const {along, around} = splitKnotSegments(cells)
    expect(Math.abs(along * around / cells - 1), String(cells)).toBeLessThan(0.02)
    expect(along / around, String(cells)).toBeGreaterThan(6.5)
    expect(along / around, String(cells)).toBeLessThan(9.5)
  }
})
test('both axes can be chosen by hand, and what is no knot is refused', () => {
  const axes = {
    along: 48,
    around: 6,
  }
  expect(splitKnotSegments(axes)).toEqual(axes)
  for (const segments of [0, -8192, 5, Number.NaN, Infinity, {
    along: 256,
    around: 2,
  }, {
    along: 256.5,
    around: 32,
  }]) {
    expect(() => splitKnotSegments(segments), JSON.stringify(segments)).toThrow(RangeError)
  }
})
test('every cell is two triangles, and only the density of the mesh changes', () => {
  const plain = createKnotGeometry()
  const relief = createKnotGeometry({
    along: 512,
    around: 24,
  })
  try {
    expect(plain.getIndex()!.count / 3).toBe(16_384)
    expect(relief.getIndex()!.count / 3).toBe(512 * 24 * 2)
    expect(Object.values(plain.parameters)).toEqual([...knotGeometryArgs])
    expect(relief.parameters).toEqual({
      ...plain.parameters,
      tubularSegments: 512,
      radialSegments: 24,
    })
    expect(relief.getAttribute('tangent').count).toBe(relief.getAttribute('position').count)
  } finally {
    plain.dispose()
    relief.dispose()
  }
})
test('each cut is made once, however it is asked for, and disposed once', () => {
  const geometries = new KnotGeometries
  const plain = geometries.get()
  const fine = geometries.get(32_768)
  let disposals = 0
  for (const geometry of [plain, fine]) {
    geometry.addEventListener('dispose', () => disposals++)
  }
  expect(geometries.get(defaultKnotSegments)).toBe(plain)
  expect(geometries.get({
    along: 256,
    around: 32,
  })).toBe(plain)
  expect(fine).not.toBe(plain)
  geometries.dispose()
  geometries.dispose()
  expect(disposals).toBe(2)
})
