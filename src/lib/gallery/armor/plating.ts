import type {LatticePoint} from '../curios/lattice.ts'
import type {Vec3} from '../types.ts'

import {BufferGeometry, Float32BufferAttribute, Quaternion, SphereGeometry, Vector3} from 'three/webgpu'

/** the attribute a metal reads as its mask (see `MetalMaterial`), where a point of its steel lies: how far in a hole, and how freshly polished */
export const steelMask = {
  name: 'steelMask',
  size: 2,
} as const

/**
 * An open sheet over `rows` of as many points each, its columns not closing round, with smooth normals.
 * Seen from its outside, the rows run down it and the points of every row to the right, like the front of a `latticeGeometry`.
 */
export function sheetGeometry(rows: ReadonlyArray<ReadonlyArray<LatticePoint>>) {
  const columns = rows[0].length
  if (rows.length < 2 || columns < 2 || rows.some(row => row.length !== columns)) {
    throw new RangeError('A sheet needs at least two rows of at least two points each, all as long.')
  }
  const points = rows.flat()
  const positions = new Float32Array(points.length * 3)
  const values = new Float32Array(points.length * steelMask.size)
  for (const [index, {position, values: own = [0, 0]}] of points.entries()) {
    positions.set(position, index * 3)
    values.set(own, index * steelMask.size)
  }
  const indices: Array<number> = []
  for (let row = 0; row < rows.length - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const a = row * columns + column
      const [b, c, d] = [a + columns, a + 1, a + columns + 1]
      indices.push(a, b, c, c, b, d)
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute(steelMask.name, new Float32BufferAttribute(values, steelMask.size))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/** Rivet heads, low domes on a surface at the points, facing out along its normals. */
export function rivetHeads(points: ReadonlyArray<{
  normal: Vector3
  position: Vec3
}>, radius: number, polish = 0.5) {
  const up = new Vector3(0, 1, 0)
  const turn = new Quaternion
  return points.map(({normal, position}) => {
    const head = new SphereGeometry(radius, 6, 2, 0, Math.PI * 2, 0, Math.PI / 2)
    head.deleteAttribute('uv')
    head.scale(1, 0.5, 1).applyQuaternion(turn.setFromUnitVectors(up, normal)).translate(...position)
    const mask = Float32Array.from({length: head.getAttribute('position').count * 2}, (_, index) => (index % 2 ? polish : 0))
    head.setAttribute(steelMask.name, new Float32BufferAttribute(mask, steelMask.size))
    return head
  })
}
