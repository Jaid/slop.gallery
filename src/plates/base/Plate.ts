import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'

import {Euler} from 'three/webgpu'

import Pickup from '#src/lib/gallery/pickups/Pickup.ts'

/** An unplaced serving plate. The flat well bears the food, the foot stands at y = 0 and radius bounds the outermost point of the lip in either detail level. */
export default abstract class Plate extends Pickup {
  readonly bullet = false
  /** how high above the well food starts out, in meters, to drop onto the china and come to rest wherever its shape bears it */
  readonly dropHeight: number = 0.01
  readonly mass = 1.15
  abstract readonly radius: number
  readonly reach = 0.39
  readonly wellHeight = 0.012
  abstract readonly wellRadius: number

  constructor(private readonly footRadius: number, private readonly lipHeight: number) {
    super()
  }

  /** A ring of beads for its foot and a solid well, then a shoulder of slightly overlapping sloped tiles. Unlike a single hull this leaves the well hollow, and unlike a concave trimesh it can be thrown at the gallery’s welded floors. */
  get shapes(): ReadonlyArray<PickupShape> {
    const footHeight = 0.005
    const sectors = 16
    const half = Math.PI / sectors
    const inner = this.wellRadius - 0.003
    const outer = this.radius * Math.cos(half)
    const rise = this.lipHeight - this.wellHeight
    const slope = Math.atan2(rise, outer - inner)
    const thickness = 0.006
    const distance = (inner + outer) / 2 + Math.sin(slope) * thickness / 2
    const bead = footHeight / 2
    // Never a flat foot under the well: where two discs overlap only partly, Rapier 0.21 may push them apart the wrong way, which held food landing on the well down by its edge.
    return [...Array.from({length: 8}, (_, i): PickupShape => {
      const yaw = i * Math.PI / 4
      return {
        kind: 'ball',
        radius: bead,
        position: [(this.footRadius - bead) * Math.sin(yaw), bead, (this.footRadius - bead) * Math.cos(yaw)],
      }
    }), {
      kind: 'cylinder',
      position: [0, (this.wellHeight + footHeight) / 2, 0],
      radius: this.wellRadius,
      height: this.wellHeight - footHeight,
      border: 0.001,
    }, ...Array.from({length: sectors}, (_, i): PickupShape => {
      const yaw = i * 2 * half
      const turn = new Euler(-slope, yaw, 0, 'YXZ')
      const {x, y, z} = turn.reorder('XYZ')
      return {
        kind: 'box',
        size: [2 * outer * Math.tan(half), thickness, Math.hypot(outer - inner, rise)],
        position: [distance * Math.sin(yaw), (this.lipHeight + this.wellHeight - thickness * Math.cos(slope)) / 2, distance * Math.cos(yaw)],
        rotation: [x, y, z],
        border: 0.0015,
      }
    })]
  }
}
