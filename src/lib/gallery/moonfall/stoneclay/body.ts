import type {PickupShape} from '../../pickups/Pickup.ts'
import type {Vec3} from '../../types.ts'
import type {Field} from './field.ts'
import type {Blob, Recipe} from './recipe.ts'

import ovalFoot from '../../pickups/ovalFoot.ts'

/** From sample coordinates to meters, with the flat on the ground and the middle of the stone above the origin. */
export type Frame = {
  bottom: number
  centerX: number
  centerZ: number
  scale: number
  squash: number
}

/** Measure the solid once, before meshing. Each occupied sample counts only once toward the mass, shared by the blobs that overlap there. */
export default function stoneBody({field, members, nx, ny, nz}: Field, {length, squash, blobs}: Recipe) {
  const lobes = blobs.map(blob => new Lobe(blob))
  const strides = [1, nx, nx * ny]
  const lo = [Infinity, Infinity, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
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
            lo[axis] = Math.min(lo[axis], coordinate - d / (d - before))
          }
          if (after >= 0) {
            hi[axis] = Math.max(hi[axis], coordinate + d / (d - after))
          }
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
  const shapes: Array<PickupShape> = []
  let weight = 0
  let x = 0
  let z = 0
  for (const lobe of lobes) {
    const shape = lobe.shape(frame)
    if (!shape) {
      continue
    }
    shapes.push(shape)
    weight += lobe.weight
    x += lobe.weight * shape.position[0]
    z += lobe.weight * shape.position[2]
  }
  // The contact patches carry the stone but add no mass. Center them below the compound’s center of mass, not the middle of its box.
  for (const patch of ovalFoot(size[0] * 0.3, size[2] * 0.3, 0.008, x / weight, z / weight)) {
    shapes.push({
      ...patch,
      density: 0,
    })
  }
  return {
    frame,
    size,
    shapes,
    volume: occupied * scale ** 3 * squash,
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

  /** One rounded primitive in the blob’s orientation. Keep it just above the contact patches so a broad face can’t creep across the welded terrain. */
  shape({scale, squash, centerX, centerZ, bottom}: Frame): PickupShape | undefined {
    if (!this.weight) {
      return
    }
    const {cos, sin, turn} = this.blob
    const u = (this.left + this.right) / 2
    const w = (this.front + this.back) / 2
    const x = (u * cos - w * sin - centerX) * scale
    const z = (u * sin + w * cos - centerZ) * scale
    const low = Math.max(0.004, (this.bottom - 0.5 - bottom) * scale * squash)
    const high = (this.top + 0.5 - bottom) * scale * squash
    // Ease the broad shoulders of the rounded box back inside the ellipsoid, particularly at oblique cuts.
    const width = (this.right - this.left + 1) * scale * 0.95
    const depth = (this.front - this.back + 1) * scale * 0.95
    const height = high - low
    const thickness = Math.min(width, height, depth)
    // Nothing to collide with if the planes left only a sliver of this blob.
    if (thickness < 0.003) {
      return
    }
    return {
      kind: 'box',
      position: [x, (low + high) / 2, z],
      rotation: [0, -turn, 0],
      size: [width, height, depth],
      border: thickness * 0.47,
      density: this.weight / (width * height * depth),
    }
  }
}
