import type {CarvedPart} from './Carving.ts'

import {clamp, degreesToRadians} from 'math'
import {Vector3} from 'three/webgpu'

import Groups from './Groups.ts'

/** the corner that follows on its face */
const after = (corner: number) => (corner % 3 === 2 ? corner - 2 : corner + 1)

/** Shades a closed form smoothly across every edge blunter than its crease and keeps the others sharp by parting their vertices. `corners` names the vertex at each corner of its faces. */
export default function roundEdges({crease, indices, points}: CarvedPart) {
  const facing = new Float32Array(indices.length)
  const angles = new Float32Array(indices.length)
  const normal = new Vector3
  const sides = [new Vector3, new Vector3, new Vector3]
  for (let face = 0; face < indices.length; face += 3) {
    for (const [k, side] of sides.entries()) {
      side.subVectors(points[indices[face + (k + 1) % 3]], points[indices[face + k]]).normalize()
    }
    normal.crossVectors(sides[0], sides[1]).normalize().toArray(facing, face)
    for (const [k, side] of sides.entries()) {
      angles[face + k] = Math.acos(clamp(-side.dot(sides[(k + 2) % 3]), -1, 1))
    }
  }
  // the corners at each point: those of point p start at starts[p]
  const starts = new Uint32Array(points.length + 1)
  for (const point of indices) {
    starts[point + 1]++
  }
  for (let point = 0; point < points.length; point++) {
    starts[point + 1] += starts[point]
  }
  const filled = starts.slice()
  const cornersAt = new Uint32Array(indices.length)
  for (const [corner, point] of indices.entries()) {
    cornersAt[filled[point]++] = corner
  }
  const smooth = Math.cos(degreesToRadians(crease))
  const groups = new Groups(indices.length)
  for (const [corner, from] of indices.entries()) {
    const next = after(corner)
    const to = indices[next]
    if (from > to) {
      continue // the face on the other side of the edge sees to it
    }
    for (let i = starts[to]; i < starts[to + 1]; i++) {
      const mate = cornersAt[i]
      if (indices[after(mate)] !== from) {
        continue
      }
      const face = corner - corner % 3
      const other = mate - mate % 3
      if (facing[face] * facing[other] + facing[face + 1] * facing[other + 1] + facing[face + 2] * facing[other + 2] > smooth) {
        groups.join(corner, after(mate))
        groups.join(next, mate)
      }
      break
    }
  }
  const vertices = new Int32Array(indices.length)
  vertices.fill(-1)
  const positions: Array<Vector3> = []
  const normals: Array<Vector3> = []
  const corners = indices.map((point, corner) => {
    const group = groups.of(corner)
    if (vertices[group] === -1) {
      vertices[group] = positions.push(points[point]) - 1
      normals.push(new Vector3)
    }
    normals[vertices[group]].addScaledVector(normal.fromArray(facing, corner - corner % 3), angles[corner])
    return vertices[group]
  })
  return {
    corners,
    normals,
    positions,
  }
}
