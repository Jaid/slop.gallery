import type {LatticePoint} from '../../src/lib/gallery/curios/lattice.ts'

import {expect, test} from 'bun:test'

import latticeGeometry from '../../src/lib/gallery/curios/lattice.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {collapsedTriangles} from './fixtures/geometry.ts'

/** how many points a ring has */
const around = 12
/** a ring of points `radius` out from the axis at the height, with the value, round to the right as seen from outside */
const ring = (y: number, radius: number, value: number) => Array.from({length: around}, (_, point): LatticePoint => {
  const angle = Math.PI * 2 * point / around
  return {
    position: [Math.sin(angle) * radius, y, Math.cos(angle) * radius],
    values: [value],
  }
})
const shade = {
  name: 'shade',
  size: 1,
}
test('a lattice closes round its rows and its caps into a solid facing out', () => {
  const post = latticeGeometry([ring(2, 0.1, 0), ring(1, 0.1, 0), ring(0, 0.1, 0)], {
    start: {
      position: [0, 2, 0],
      values: [0],
    },
    end: {
      position: [0, 0, 0],
      values: [0],
    },
    extra: shade,
  })
  try {
    // two bands of quads and two fans
    expect(triangleCount(post)).toBe(2 * around * 2 + 2 * around)
    expect(post.getAttribute('shade').count).toBe(post.getAttribute('position').count)
    // Every edge joins two triangles, which run along it opposite ways.
    const index = post.index!
    const edges = new Map<string, number>
    for (let corner = 0; corner < index.count; corner += 3) {
      for (const [from, to] of [[0, 1], [1, 2], [2, 0]]) {
        const edge = `${index.getX(corner + from)}→${index.getX(corner + to)}`
        edges.set(edge, (edges.get(edge) ?? 0) + 1)
      }
    }
    expect(edges.size).toBe(index.count)
    for (const edge of edges.keys()) {
      expect(edges.has(edge.split('→').toReversed().join('→'))).toBe(true)
    }
    // Round its middle row, it faces away from its axis.
    const [positions, normals] = [post.getAttribute('position'), post.getAttribute('normal')]
    for (let point = around; point < around * 2; point++) {
      expect((positions.getX(point) * normals.getX(point) + positions.getZ(point) * normals.getZ(point)) / 0.1).toBeCloseTo(1, 6)
    }
  } finally {
    post.dispose()
  }
})
test('a lattice leaves the band between two rows laid in one place out, which part what they carry crisply', () => {
  const banded = latticeGeometry([ring(2, 0.1, 0), ring(1, 0.1, 0), ring(1, 0.1, 1), ring(0, 0.1, 1)], {extra: shade})
  try {
    expect(banded.getAttribute('position').count).toBe(around * 4)
    expect(triangleCount(banded)).toBe(2 * around * 2)
    expect(collapsedTriangles(banded)).toBe(0)
    // Either row of the two keeps its own value and the facing of its own band.
    expect([...banded.getAttribute('shade').array]).toEqual([...Array.from({length: around * 2}, () => 0), ...Array.from({length: around * 2}, () => 1)])
    const normals = banded.getAttribute('normal')
    for (let point = 0; point < normals.count; point++) {
      expect(Math.hypot(normals.getX(point), normals.getY(point), normals.getZ(point))).toBeCloseTo(1, 6)
      expect(normals.getY(point)).toBeCloseTo(0, 6)
    }
  } finally {
    banded.dispose()
  }
})
test('a lattice leaves out what collapses where a row closes to a point: the fan of a cap lying there, and half of the band leaving it', () => {
  const cone = latticeGeometry([ring(1, 0, 0), ring(0, 0.2, 0)], {
    start: {
      position: [0, 1, 0],
      values: [0],
    },
    end: {
      position: [0, 0, 0],
      values: [0],
    },
    extra: shade,
  })
  try {
    // a face up to the tip from between every two points of its foot, and the fan under it
    expect(triangleCount(cone)).toBe(around + around)
    expect(collapsedTriangles(cone)).toBe(0)
  } finally {
    cone.dispose()
  }
})
