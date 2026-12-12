import type {Recipe} from './recipe.ts'

import {simplex3d} from 'math/noise'

import {supportRadius} from './recipe.ts'

/** Samples along the longest side before reduction. */
const detail = 42
export type Field = ReturnType<typeof stoneField>

/** Sample only each blob’s neighborhood, then press in the facets and weather the fused skin. Negative inside, in core radii. */
export default function stoneField({blobs, planes, noise, seed, seam, edge}: Recipe) {
  const grain = simplex3d.create(seed)
  const warp = noise * 0.0019
  const bounds = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([x, y, z]) => {
    const edges = blobs.flatMap(blob => {
      const center = blob.x * x + blob.y * y + blob.z * z
      const radius = supportRadius(blob, x, y, z) * (1.05 + warp)
      return [center - radius, center + radius]
    })
    return [Math.min(...edges), Math.max(...edges)]
  })
  const step = Math.max(...bounds.map(([lo, hi]) => hi - lo)) / detail
  const pad = 3 * step + seam * 0.72 + 0.06
  const [nx, ny, nz] = bounds.map(([lo, hi]) => Math.ceil((hi - lo + 2 * pad) / step) + 1)
  const [ox, oy, oz] = bounds.map(([lo]) => lo - pad)
  const field = new Float32Array(nx * ny * nz)
  field.fill(10)
  // Up to sixteen blobs. Keep their membership even in overlaps, so we can measure each one independently after cutting the stone.
  const members = new Uint16Array(field.length)
  for (const [id, blob] of blobs.entries()) {
    const {x, y, z, a, b, c, cos, sin, offset, r} = blob
    const radius = Math.max(a, b, c) * (1 + warp + (seam + step * 2 + 0.07) / r)
    const startX = Math.max(0, Math.floor((x - radius - ox) / step))
    const startY = Math.max(0, Math.floor((y - radius - oy) / step))
    const startZ = Math.max(0, Math.floor((z - radius - oz) / step))
    for (let k = startZ; k < nz && oz + k * step <= z + radius; k++) {
      const dz = oz + k * step - z
      for (let j = startY; j < ny && oy + j * step <= y + radius; j++) {
        const v = (oy + j * step - y) / b
        let at = (k * ny + j) * nx + startX
        for (let i = startX; i < nx && ox + i * step <= x + radius; i++, at++) {
          const dx = ox + i * step - x
          const u = (dx * cos + dz * sin) / a
          const w = (dz * cos - dx * sin) / c
          let d = Math.hypot(u, v, w) - 1
          if (d * r > 0.1 + warp * r + seam + 2 * step) {
            continue
          }
          if (warp) {
            d += warp * simplex3d.sample(grain, u * 0.93 + offset, v * 0.93, w * 0.93)
          }
          d *= r
          if (d < 0) {
            members[at] |= 1 << id
          }
          field[at] = fuse(field[at], d, seam)
        }
      }
    }
  }
  // Press the underside of the core flat, where it rests on the crater.
  const foot = blobs[0].b * 0.63
  let at = 0
  for (let k = 0; k < nz; k++) {
    const z = oz + k * step
    for (let j = 0; j < ny; j++) {
      const y = oy + j * step
      for (let i = 0; i < nx; i++, at++) {
        if (field[at] > 0.12 + step * 2) {
          continue
        }
        const x = ox + i * step
        let d = field[at]
        for (const plane of planes) {
          d = -fuse(-d, plane.limit - x * plane.x - y * plane.y - z * plane.z, edge)
        }
        if (noise && Math.abs(d) < 0.12 + step * 2) {
          const coarse = simplex3d.sample(grain, x * 1.8, y * 1.8, z * 1.8)
          const fine = simplex3d.sample(grain, x * 4.7, y * 4.7, z * 4.7)
          d += noise * (coarse * 0.00054 + fine * 0.00019)
        }
        field[at] = -fuse(-d, y + foot, 0.12)
      }
    }
  }
  closeField(field, nx, ny, nz)
  return {
    field,
    members,
    nx,
    ny,
    nz,
  }
}

/** A polynomial smooth minimum with compact support. Outside the seam it leaves both skins alone. */
function fuse(a: number, b: number, radius: number) {
  const h = Math.max(0, radius - Math.abs(a - b))
  return Math.min(a, b) - h * h / (4 * radius)
}
/** Close ambiguous checkerboard faces before making one vertex per cell. Keep just the connected body containing the deepest point. */
function closeField(field: Float32Array, nx: number, ny: number, nz: number) {
  const plane = nx * ny
  const axes = [1, nx, plane]
  let core = 0
  let changed: boolean
  do {
    changed = false
    for (let i = plane; i < plane * (nz - 1); i++) {
      if (field[i] < field[core]) {
        core = i
      }
      if (field[i] >= 0) {
        continue
      }
      for (let axis = 0; axis < 3; axis++) {
        const a = i + axes[axis]
        if (field[a] < 0) {
          continue
        }
        const stride = axes[(axis + 1) % 3]
        for (let sign = -1; sign <= 1; sign += 2) {
          const b = i + sign * stride
          if (field[b] < 0 || field[a + sign * stride] >= 0) {
            continue
          }
          field[field[a] < field[b] ? a : b] = -0.0001
          changed = true
        }
      }
    }
  } while (changed)
  const queue = new Int32Array(field.length)
  const seen = new Uint8Array(field.length)
  function flood(start: number, inside: boolean) {
    queue[0] = start
    seen[start] = 1
    let tail = 1
    for (let head = 0; head < tail; head++) {
      const i = queue[head]
      for (let axis = 0; axis < 3; axis++) {
        for (let sign = -1; sign <= 1; sign += 2) {
          const next = i + sign * axes[axis]
          if (seen[next] !== 0 || (inside ? field[next] >= 0 : field[next] < 0)) {
            continue
          }
          queue[tail++] = next
          seen[next] = 1
        }
      }
    }
  }
  // Everything unreachable from either side is a floating speck or an enclosed air pocket.
  flood(core, true)
  flood(0, false)
  for (let i = 0; i < field.length; i++) {
    if (!seen[i]) {
      field[i] = -field[i]
    }
  }
}
