import type {Frame} from './body.ts'
import type {Grid} from './field.ts'

import {MeshoptSimplifier} from 'meshoptimizer/simplifier'

// Wait once at module load so neither constructing a rock nor requesting a mesh needs an async API.
await MeshoptSimplifier.ready

export type Mesh = {
  indices: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>
  normals: Float32Array<ArrayBuffer>
  positions: Float32Array<ArrayBuffer>
}

/** Reduce a dense surface rather than sampling directly at the triangle budget, which would lose the narrow joins between blobs. */
export default function stoneSurface(field: Grid, frame: Frame, budget: number): Mesh {
  const dense = surfaceNets(field, frame)
  const smooth = surfaceNormals(dense.positions, dense.indices)
  const reduced = simplify(dense.indices, dense.positions, budget)
  const [remap, count] = MeshoptSimplifier.compactMesh(reduced)
  const positions = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  for (const [i, vertex] of remap.entries()) {
    if (vertex >= count) {
      continue
    }
    for (let axis = 0; axis < 3; axis++) {
      const from = i * 3 + axis
      const to = vertex * 3 + axis
      positions[to] = dense.positions[from]
      normals[to] = smooth[from]
    }
  }
  return {
    positions,
    normals,
    indices: count <= 65_536 ? new Uint16Array(reduced) : new Uint32Array(reduced),
  }
}

/** Does the edge cross the boundary of the negative half of the field? */
function crosses(a: number, b: number) {
  return a < 0 ? b >= 0 : b < 0
}
/** An edge collapse can pinch a seam into two coincident faces. Retry from the original mesh with the affected neighborhoods locked, never from the damaged reduction. */
function simplify(indices: Uint32Array, positions: Float32Array, budget: number) {
  const target = budget * 3
  if (indices.length <= target) {
    return indices
  }
  const count = positions.length / 3
  const locks = new Uint8Array(count)
  const heads = new Int32Array(count)
  const next = new Int32Array(target)
  for (let attempt = 0; attempt < 8; attempt++) {
    const [reduced] = attempt ? MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, new Float32Array(0), 0, [], locks, target, 1, ['Regularize']) : MeshoptSimplifier.simplify(indices, positions, 3, target, 1, ['Regularize'])
    if (reduced.length < 12 || reduced.length > target) {
      break
    }
    // Index outgoing edges by their start vertex. Each directed edge must occur only once.
    heads.fill(-1)
    let pinched = false
    for (let i = 0; i < reduced.length; i++) {
      const a = reduced[i]
      const b = reduced[i % 3 === 2 ? i - 2 : i + 1]
      for (let j = heads[a]; j !== -1; j = next[j]) {
        if (reduced[j % 3 === 2 ? j - 2 : j + 1] === b) {
          locks[a] = 1
          locks[b] = 1
          pinched = true
          break
        }
      }
      next[i] = heads[a]
      heads[a] = i
    }
    if (!pinched) {
      return reduced
    }
    // Lock one more ring of the dense surface around each pinch.
    const expanded = locks.slice()
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i]
      const b = indices[i + 1]
      const c = indices[i + 2]
      if (!(locks[a] || locks[b] || locks[c])) {
        continue
      }
      expanded[a] = 1
      expanded[b] = 1
      expanded[c] = 1
    }
    locks.set(expanded)
  }
  throw new RangeError('The mesh cannot be reduced to the requested budget while preserving its topology.')
}
/** Surface nets. A vertex at the average of each cell’s edge crossings, then a quad around each crossing. */
function surfaceNets({field, nx, ny, nz}: Grid, {centerX, centerZ, bottom, scale, squash}: Frame) {
  const plane = nx * ny
  const axes = [1, nx, plane]
  const cells = new Uint32Array(field.length)
  const points: Array<number> = []
  const triangles: Array<number> = []
  const corners = [0, 1, nx, nx + 1, plane, plane + 1, plane + nx, plane + nx + 1]
  for (let z = 0; z < nz - 1; z++) {
    for (let y = 0; y < ny - 1; y++) {
      for (let x = 0; x < nx - 1; x++) {
        const i = x + nx * y + plane * z
        let mask = 0
        for (let k = 0; k < 8; k++) {
          if (field[i + corners[k]] < 0) {
            mask |= 1 << k
          }
        }
        if (!mask || mask === 255) {
          continue
        }
        let count = 0
        let u = 0
        let v = 0
        let w = 0
        for (let k = 0; k < 8; k++) {
          const a = field[i + corners[k]]
          for (let axis = 0; axis < 3; axis++) {
            if (k & 1 << axis) {
              continue
            }
            const b = field[i + corners[k] + axes[axis]]
            if (!crosses(a, b)) {
              continue
            }
            const t = a / (a - b)
            u += axis === 0 ? t : k & 1
            v += axis === 1 ? t : k >> 1 & 1
            w += axis === 2 ? t : k >> 2
            count++
          }
        }
        const vertex = points.length / 3
        cells[i] = vertex
        points.push(x + u / count, y + v / count, z + w / count)
        for (let axis = 0; axis < 3; axis++) {
          if (!crosses(field[i], field[i + axes[axis]])) {
            continue
          }
          const a = axes[(axis + 1) % 3]
          const b = axes[(axis + 2) % 3]
          const right = cells[i - a]
          const left = cells[i - b]
          const back = cells[i - a - b]
          if (field[i] < 0) {
            triangles.push(vertex, right, back, vertex, back, left)
          } else {
            triangles.push(vertex, left, back, vertex, back, right)
          }
        }
      }
    }
  }
  const positions = new Float32Array(points.length)
  const indices = new Uint32Array(triangles)
  for (let i = 0; i < points.length; i += 3) {
    positions[i] = (points[i] - centerX) * scale
    positions[i + 1] = (points[i + 1] - bottom) * scale * squash
    positions[i + 2] = (points[i + 2] - centerZ) * scale
  }
  return {
    indices,
    positions,
  }
}
/** Retain the smooth normals of the dense surface at the vertices that survive simplification. */
function surfaceNormals(positions: Float32Array, indices: Uint32Array) {
  const normals = new Float32Array(positions.length)
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3
    const b = indices[i + 1] * 3
    const c = indices[i + 2] * 3
    const ux = positions[b] - positions[a]
    const uy = positions[b + 1] - positions[a + 1]
    const uz = positions[b + 2] - positions[a + 2]
    const vx = positions[c] - positions[a]
    const vy = positions[c + 1] - positions[a + 1]
    const vz = positions[c + 2] - positions[a + 2]
    const x = uy * vz - uz * vy
    const y = uz * vx - ux * vz
    const z = ux * vy - uy * vx
    for (let k = i; k < i + 3; k++) {
      const at = indices[k] * 3
      normals[at] += x
      normals[at + 1] += y
      normals[at + 2] += z
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1
    normals[i] /= length
    normals[i + 1] /= length
    normals[i + 2] /= length
  }
  return normals
}
