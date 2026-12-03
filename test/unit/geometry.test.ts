import {describe, expect, test} from 'bun:test'

import {BufferAttribute, BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape} from 'three/webgpu'

import {dropTriangles, triangleCount} from '../../src/lib/geometry.ts'

describe('dropping triangles', () => {
  test('takes the corners of the dropped ones out of every attribute of a geometry without an index, and its groups with them', () => {
    const square = new Shape
    square.moveTo(0, 0).lineTo(1, 0).lineTo(1, 1).lineTo(0, 1).closePath()
    const slab = new ExtrudeGeometry(square, {
      depth: 0.2,
      bevelEnabled: false,
    })
    try {
      expect(slab.index).toBeNull()
      expect(triangleCount(slab)).toBe(12)
      expect(slab.groups).toHaveLength(2)
      // the lid at its start
      const open = dropTriangles(slab, (a, b, c) => Math.max(a.z, b.z, c.z) < 1e-9)
      expect(open).toBe(slab)
      expect(triangleCount(slab)).toBe(10)
      expect(slab.groups).toHaveLength(0)
      for (const name of ['position', 'normal', 'uv']) {
        expect(slab.getAttribute(name).count).toBe(30)
        expect(slab.getAttribute(name).array).toBeInstanceOf(Float32Array)
      }
      const depths = Array.from({length: 10}, (_, triangle) => Math.max(...[0, 1, 2].map(corner => slab.getAttribute('position').getZ(triangle * 3 + corner))))
      expect(Math.min(...depths)).toBeCloseTo(0.2, 6)
      // Every corner keeps what it carried: the other lid still faces along the slab.
      const normals = slab.getAttribute('normal')
      const lid = Array.from({length: 30}, (_, corner) => corner).filter(corner => Math.abs(normals.getZ(corner) - 1) < 1e-6)
      expect(lid).toHaveLength(6)
      expect(lid.every(corner => Math.abs(slab.getAttribute('position').getZ(corner) - 0.2) < 1e-6)).toBe(true)
    } finally {
      slab.dispose()
    }
  })
  test('takes them out of the index of a geometry that has one, with the points no triangle is left of, and leaves a geometry that loses none as it is', () => {
    const quad = new BufferGeometry
    quad.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3))
    quad.setAttribute('shade', new BufferAttribute(Uint8Array.of(0, 85, 170, 255), 1, true))
    quad.setIndex([0, 1, 2, 0, 2, 3])
    quad.addGroup(0, 6, 0)
    try {
      const index = quad.index
      dropTriangles(quad, () => false)
      expect(quad.index).toBe(index)
      expect(quad.groups).toHaveLength(1)
      // the one with a corner at the far end of x and none at the far end of y
      dropTriangles(quad, (a, b, c) => Math.max(a.y, b.y, c.y) < 1 || Math.min(a.x, b.x, c.x) > 0)
      expect([...quad.index!.array]).toEqual([0, 1, 2, 0, 2, 3])
      // the one with the corner at the near end of x and the far end of y, which is the first one’s corner too
      dropTriangles(quad, (a, b, c) => [a, b, c].some(({x, y}) => x === 1 && y === 0))
      expect([...quad.index!.array]).toEqual([0, 1, 2])
      expect(quad.groups).toHaveLength(0)
      // The points left are the first, the third and the fourth, with what they carry.
      expect([...quad.getAttribute('position').array]).toEqual([0, 0, 0, 1, 1, 0, 0, 1, 0])
      expect([...quad.getAttribute('shade').array]).toEqual([0, 170, 255])
      expect(quad.getAttribute('shade').normalized).toBe(true)
    } finally {
      quad.dispose()
    }
  })
})
