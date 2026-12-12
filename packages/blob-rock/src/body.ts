import type {Field} from './field.ts'
import type {Blob, Recipe} from './recipe.ts'
import type {Vec3} from 'math'

export type ColliderOptions = {
  /** Keep the compound above this height, leaving room for separate ground contacts. Defaults to zero. */
  clearance?: number
  /** Discard slivers thinner than this in any direction. Defaults to zero. */
  minimumThickness?: number
}

/** A rounded box. Size includes the rounded border. Rotation is XYZ Euler in radians. */
export type LobeShape = {
  border: number
  position: Vec3
  rotation: Vec3
  size: Vec3
  /** Relative mass, accounting for overlap with the other blobs. */
  weight: number
}

export type Collider = {
  centerOfMass: Vec3
  shapes: Array<LobeShape>
}

/** From sample coordinates to rock units, with the flat on the ground and the middle of the stone above the origin. */
export type Frame = {
  bottom: number
  centerX: number
  centerZ: number
  scale: number
  squash: number
}

/** Measure the solid once, before meshing. Each occupied sample counts only once toward the mass, shared by the blobs that overlap there. */
export default function measure({field, members, nx, ny, nz}: Field, {length, squash, blobs}: Recipe) {
  const lobes = blobs.map(blob => new Lobe(blob))
  const strides = [1, nx, nx * ny]
  const lo = [Infinity, Infinity, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  let crossings = 0
  let occupied = 0
  let at = 0
  for (let z = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++, at++) {
        const d = field[at]
        if (d >= 0) {
          continue
        }
        occupied++
        // Interpolate the six possible crossings out of this sample for the common frame.
        for (let axis = 0; axis < 3; axis++) {
          const coordinate = axis === 0 ? x : (axis === 1 ? y : z)
          const before = field[at - strides[axis]]
          const after = field[at + strides[axis]]
          if (before >= 0) {
            crossings++
            lo[axis] = Math.min(lo[axis], coordinate - d / (d - before))
          }
          if (!(after >= 0)) {
            continue
          }
          crossings++
          hi[axis] = Math.max(hi[axis], coordinate + d / (d - after))
        }
        let count = 0
        for (let bits = members[at]; bits; bits &= bits - 1) {
          count++
        }
        for (let bits = members[at]; bits; bits &= bits - 1) {
          const index = 31 - Math.clz32(bits & -bits)
          lobes[index].include(x, y, z, 1 / count)
        }
      }
    }
  }
  const width = hi[0] - lo[0]
  const height = (hi[1] - lo[1]) * squash
  const depth = hi[2] - lo[2]
  const scale = length / Math.max(width, height, depth)
  const size: Vec3 = [width * scale, height * scale, depth * scale]
  const frame: Frame = {
    bottom: lo[1],
    centerX: (lo[0] + hi[0]) / 2,
    centerZ: (lo[2] + hi[2]) / 2,
    scale,
    squash,
  }
  return {
    frame,
    size,
    lobes,
    triangles: crossings * 2,
    volume: occupied * scale ** 3 * squash,
  }
}

export function colliderOf({lobes, frame}: ReturnType<typeof measure>, {clearance = 0, minimumThickness = 0}: ColliderOptions): Collider {
  if (!Number.isFinite(clearance) || clearance < 0 || !Number.isFinite(minimumThickness) || minimumThickness < 0) {
    throw new RangeError('Collider clearance and minimum thickness must be finite and nonnegative.')
  }
  const shapes: Array<LobeShape> = []
  let weight = 0
  let x = 0
  let y = 0
  let z = 0
  for (const lobe of lobes) {
    const shape = lobe.shape(frame, clearance, minimumThickness)
    if (!shape) {
      continue
    }
    shapes.push(shape)
    weight += lobe.weight
    x += lobe.weight * shape.position[0]
    y += lobe.weight * shape.position[1]
    z += lobe.weight * shape.position[2]
  }
  if (!weight) {
    throw new RangeError('No blob remains at this clearance and minimum thickness.')
  }
  return {
    shapes,
    centerOfMass: [x / weight, y / weight, z / weight],
  }
}

/** The part of one blob left inside the cut stone, measured along the blob’s own axes. */
class Lobe {
  back = Infinity
  bottom = Infinity
  front = -Infinity
  left = Infinity
  right = -Infinity
  top = -Infinity
  weight = 0

  constructor(readonly blob: Blob) {}

  include(x: number, y: number, z: number, share: number) {
    const {cos, sin} = this.blob
    const u = x * cos + z * sin
    const w = z * cos - x * sin
    this.left = Math.min(this.left, u)
    this.right = Math.max(this.right, u)
    this.bottom = Math.min(this.bottom, y)
    this.top = Math.max(this.top, y)
    this.back = Math.min(this.back, w)
    this.front = Math.max(this.front, w)
    this.weight += share
  }

  /** One rounded primitive in the blob’s orientation. */
  shape({scale, squash, centerX, centerZ, bottom}: Frame, clearance: number, minimumThickness: number): LobeShape | undefined {
    if (!this.weight) {
      return
    }
    const {cos, sin, turn} = this.blob
    const u = (this.left + this.right) / 2
    const w = (this.front + this.back) / 2
    const x = (u * cos - w * sin - centerX) * scale
    const z = (u * sin + w * cos - centerZ) * scale
    const low = Math.max(clearance, (this.bottom - 0.5 - bottom) * scale * squash)
    const high = (this.top + 0.5 - bottom) * scale * squash
    // Ease the broad shoulders of the rounded box back inside the ellipsoid, particularly at oblique cuts.
    const width = (this.right - this.left + 1) * scale * 0.95
    const depth = (this.front - this.back + 1) * scale * 0.95
    const height = high - low
    const thickness = Math.min(width, height, depth)
    // Nothing to collide with if the planes left only a sliver of this blob.
    if (thickness <= 0 || thickness < minimumThickness) {
      return
    }
    return {
      position: [x, (low + high) / 2, z],
      rotation: [0, -turn, 0],
      size: [width, height, depth],
      border: thickness * 0.47,
      weight: this.weight,
    }
  }
}
