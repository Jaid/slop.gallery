import type {BufferGeometry} from 'three/webgpu'

import {expect} from 'bun:test'

import {computeMeshVolume} from 'three-bvh-csg'
import {Vector3} from 'three/webgpu'

const key = (vector: Vector3) => [vector.x, vector.y, vector.z].map(value => Math.round(value * 1e5)).join(':')
const point = (attribute: ReturnType<BufferGeometry['getAttribute']>, index: number) => new Vector3(attribute.getX(index), attribute.getY(index), attribute.getZ(index))

/** The volume of the whole solid the part’s buffers hold, in cubic meters, whatever of it its draw range leaves out, like the back a wall’s trim keeps for its collider only. */
export function solidVolume(part: BufferGeometry) {
  const solid = part.clone()
  solid.setDrawRange(0, Infinity)
  try {
    return computeMeshVolume(solid)
  } finally {
    solid.dispose()
  }
}

/** How many of the part’s triangles have no area: fewer than a square micrometer, collapsed to a line or a point. */
export function collapsedTriangles(part: BufferGeometry) {
  const positions = part.getAttribute('position')
  const corners = part.index ? part.index.count : positions.count
  let collapsed = 0
  for (let i = 0; i < corners; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map(corner => point(positions, part.index ? part.index.getX(corner) : corner))
    if (b.sub(a).cross(c.sub(a)).length() / 2 <= 1e-12) {
      collapsed++
    }
  }
  return collapsed
}

/** Every triangle has area, faces along its shading normals and every edge is shared by exactly two triangles. */
export function expectClosedAndOutward(part: BufferGeometry) {
  const positions = part.getAttribute('position')
  const normals = part.getAttribute('normal')
  const indices = part.index!
  const edges = new Map<string, number>
  for (let i = 0; i < indices.count; i += 3) {
    const ids = [indices.getX(i), indices.getX(i + 1), indices.getX(i + 2)]
    const [a, b, c] = ids.map(index => point(positions, index))
    const face = b.clone().sub(a).cross(c.clone().sub(a))
    expect(face.length()).toBeGreaterThan(1e-10)
    const shading = ids.reduce((sum, index) => sum.add(point(normals, index)), new Vector3).normalize()
    expect(face.normalize().dot(shading)).toBeGreaterThan(0.9)
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      const edge = [key(from), key(to)].toSorted().join('/')
      edges.set(edge, (edges.get(edge) ?? 0) + 1)
    }
  }
  expect(edges.values().every(count => count === 2)).toBe(true)
}

/** moves the lines `joinedStone` measures along off the middle, where a symmetrical part has its edges, as a share of their spacing */
const shift = 0.382

/** The volume within closed forms that run into each other, in cubic meters, and its center of mass, counting what they share once. Measured along vertical lines `spacing` meters apart. */
export function joinedStone(part: BufferGeometry, spacing = 0.02) {
  const positions = part.getAttribute('position')
  const indices = part.index!
  const lines = new Map<string, {
    crossings: Array<[y: number, turn: number]>
    x: number
    z: number
  }>
  for (let i = 0; i < indices.count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map(corner => point(positions, indices.getX(corner)))
    const area = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z)
    if (area === 0) {
      continue
    }
    for (let column = Math.ceil(Math.min(a.x, b.x, c.x) / spacing - shift); (column + shift) * spacing <= Math.max(a.x, b.x, c.x); column++) {
      for (let row = Math.ceil(Math.min(a.z, b.z, c.z) / spacing - shift); (row + shift) * spacing <= Math.max(a.z, b.z, c.z); row++) {
        const x = (column + shift) * spacing
        const z = (row + shift) * spacing
        const u = ((b.z - z) * (c.x - x) - (b.x - x) * (c.z - z)) / area
        const v = ((c.z - z) * (a.x - x) - (c.x - x) * (a.z - z)) / area
        if (u >= 0 && v >= 0 && u + v <= 1) {
          // A face looking down is where the line enters a form, one looking up where it leaves it.
          lines.getOrInsertComputed(`${column}:${row}`, () => ({
            crossings: [],
            x,
            z,
          })).crossings.push([u * a.y + v * b.y + (1 - u - v) * c.y, area > 0 ? -1 : 1])
        }
      }
    }
  }
  let length = 0
  const center = new Vector3
  for (const {crossings, x, z} of lines.values()) {
    let depth = 0
    let entry = 0
    for (const [y, turn] of crossings.toSorted(([a], [b]) => a - b)) {
      if (depth === 0) {
        entry = y
      }
      depth += turn
      if (!(depth === 0)) {
        continue
      }
      length += y - entry
      center.addScaledVector(new Vector3(x, (y + entry) / 2, z), y - entry)
    }
  }
  return {
    center: center.divideScalar(length),
    volume: length * spacing ** 2,
  }
}
