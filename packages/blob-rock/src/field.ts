import type {Frame} from './body.ts'
import type {Recipe} from './recipe.ts'

import {lerp} from 'math'
import {simplex3d} from 'math/noise'

import {supportRadius} from './recipe.ts'

/** Samples along the longest side of the undisturbed grid. This resolution fixes the body and its frame, even when a mesh asks for more. */
const baseDetail = 42
export type Field = ReturnType<typeof stoneField>
export type Grid = {
  field: Float32Array
  nx: number
  ny: number
  nz: number
  ox: number
  oy: number
  oz: number
  step: number
}

/** Sample only each blob’s neighborhood, then press in the facets and weather the fused skin. Negative inside, in core radii. */
export default function stoneField(recipe: Recipe) {
  const {blobs, noise, seam} = recipe
  const warp = noise * 0.0019
  const bounds = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([x, y, z]) => {
    const edges = blobs.flatMap(blob => {
      const center = blob.x * x + blob.y * y + blob.z * z
      const radius = supportRadius(blob, x, y, z) * (1.05 + warp)
      return [center - radius, center + radius]
    })
    return [Math.min(...edges), Math.max(...edges)]
  })
  const step = Math.max(...bounds.map(([lo, hi]) => hi - lo)) / baseDetail
  const pad = 3 * step + seam * 0.72 + 0.06
  const [nx, ny, nz] = bounds.map(([lo, hi]) => Math.ceil((hi - lo + 2 * pad) / step) + 1)
  const [ox, oy, oz] = bounds.map(([lo]) => lo - pad)
  const field = new Float32Array(nx * ny * nz)
  field.fill(10)
  // Up to sixteen blobs. Keep their membership even in overlaps, so we can measure each one independently after cutting the stone.
  const members = new Uint16Array(field.length)
  const grid = {
    field,
    members,
    nx,
    ny,
    nz,
    step,
    ox,
    oy,
    oz,
  }
  sample(recipe, grid, members)
  return grid
}

/** Sample a narrower grid around the same surface. Keep the original frame and physics, and only run the noise and cutting planes in a band around the boundary. */
export function refine(recipe: Recipe, coarse: Field, frame: Frame, size: ReadonlyArray<number>, ratio: number) {
  // Leave two coarse cells around the measured bounds. Cap the resolution even if the caller gives an unlimited budget.
  const factor = Math.min(256 / baseDetail, ratio)
  const step = coarse.step / factor
  const pad = 2
  const width = size[0] / frame.scale
  const depth = size[2] / frame.scale
  const height = size[1] / (frame.scale * frame.squash)
  const [nx, ny, nz] = [width, height, depth].map(span => Math.ceil((span + 2 * pad) * factor) + 1)
  const x0 = frame.centerX - width / 2 - pad
  const y0 = frame.bottom - pad
  const z0 = frame.centerZ - depth / 2 - pad
  const field = new Float32Array(nx * ny * nz)
  const grid = {
    field,
    nx,
    ny,
    nz,
    step,
    ox: coarse.ox + x0 * coarse.step,
    oy: coarse.oy + y0 * coarse.step,
    oz: coarse.oz + z0 * coarse.step,
  }
  // Interpolate first. Far from a crossing only the sign matters, so skip all the blob and noise work there.
  const active = new Uint8Array(field.length)
  const band = step * 2.5 + coarse.step * 0.1
  const stride = coarse.nx * coarse.ny
  let at = 0
  for (let z = 0; z < nz; z++) {
    const w = z0 + z / factor
    const layer = Math.floor(w) * stride
    const dz = w - Math.floor(w)
    for (let y = 0; y < ny; y++) {
      const v = y0 + y / factor
      const row = layer + Math.floor(v) * coarse.nx
      const dy = v - Math.floor(v)
      for (let x = 0; x < nx; x++, at++) {
        const u = x0 + x / factor
        const i = row + Math.floor(u)
        const dx = u - Math.floor(u)
        const d = lerp(interpolate(coarse.field, i, coarse.nx, dx, dy), interpolate(coarse.field, i + stride, coarse.nx, dx, dy), dz)
        if (Math.abs(d) < band) {
          active[at] = 1
          field[at] = 10
        } else {
          field[at] = d
        }
      }
    }
  }
  sample(recipe, grid, undefined, active)
  return {
    grid,
    frame: {
      centerX: (width / 2 + pad) * factor,
      bottom: pad * factor,
      centerZ: (depth / 2 + pad) * factor,
      scale: frame.scale / factor,
      squash: frame.squash,
    },
  }
}

function interpolate(field: Float32Array, i: number, row: number, x: number, y: number) {
  const a = lerp(field[i], field[i + 1], x)
  const b = lerp(field[i + row], field[i + row + 1], x)
  return lerp(a, b, y)
}
function sample({blobs, planes, noise, seed, seam, edge}: Recipe, {field, nx, ny, nz, step, ox, oy, oz}: Grid, members?: Uint16Array, active?: Uint8Array) {
  const grain = simplex3d.create(seed)
  const warp = noise * 0.0019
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
          if (active && !active[at]) {
            continue
          }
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
          if (members && d < 0) {
            members[at] |= 1 << id
          }
          field[at] = fuse(field[at], d, seam)
        }
      }
    }
  }
  // Press the underside of the core flat, where the stone rests.
  const foot = blobs[0].b * 0.63
  let at = 0
  for (let k = 0; k < nz; k++) {
    const z = oz + k * step
    for (let j = 0; j < ny; j++) {
      const y = oy + j * step
      for (let i = 0; i < nx; i++, at++) {
        if (active && !active[at] || field[at] > 0.12 + step * 2) {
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
