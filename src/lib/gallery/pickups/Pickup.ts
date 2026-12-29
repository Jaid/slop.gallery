import type {Vec3} from '../types.ts'
import type {BufferGeometry, Material} from 'three/webgpu'

/**
 * A primitive of a pickup’s body, in its own frame: where its middle lies, how it is turned, as Euler angles, and how heavy it is for its size, as a share of how heavy the pickup’s other shapes are for theirs, 1 by default; then its kind and size, in meters.
 * A `box` is as big all told as its `size`, its edges rounded off by `border`; a `ball` as big as its `radius`; a `capsule` runs along its own y, `length` between the middles of its round ends; a `cylinder` stands along its own y, as `height` high and as far out as `radius` all told, its rims rounded off by `border`.
 */
export type PickupShape = {
  density?: number
  position: Vec3
  rotation?: Vec3
} & ({
  border?: number
  height: number
  kind: 'cylinder'
  radius: number
} | {
  border?: number
  kind: 'box'
  size: Vec3
} | {
  kind: 'ball'
  radius: number
} | {
  kind: 'capsule'
  length: number
  radius: number
})
/** a collider of a pickup’s body as Rapier builds it: the shape, named like `ColliderDesc`’s method that makes it, with its arguments, where its middle lies and how it is turned, as Euler angles, and how heavy it is, in kilograms */
export type PickupCollider = {
  mass: number
  position: Vec3
  rotation: Vec3
} & ({
  args: [halfHeight: number, radius: number, border: number]
  shape: 'roundCylinder'
} | {
  args: [halfHeight: number, radius: number]
  shape: 'capsule' | 'cylinder'
} | {
  args: [halfX: number, halfY: number, halfZ: number, border: number]
  shape: 'roundCuboid'
} | {
  args: [halfX: number, halfY: number, halfZ: number]
  shape: 'cuboid'
} | {
  args: [radius: number]
  shape: 'ball'
})
/** a mesh of a pickup: its geometry in the pickup’s own frame and its material */
export type PickupPart = {
  geometry: BufferGeometry
  material: Material
  name: string
}

/** How much room the shape takes up, in cubic meters, its rounded edges taken as square. */
function volumeOf(shape: PickupShape) {
  switch (shape.kind) {
    case 'ball': {
      return 4 / 3 * Math.PI * shape.radius ** 3
    }
    case 'box': {
      return shape.size[0] * shape.size[1] * shape.size[2]
    }
    case 'capsule': {
      return Math.PI * shape.radius ** 2 * (shape.length + 4 / 3 * shape.radius)
    }
    case 'cylinder': {
      return Math.PI * shape.radius ** 2 * shape.height
    }
  }
}
/** The shape as Rapier builds it, as heavy as `mass`. */
function colliderOf(shape: PickupShape, mass: number): PickupCollider {
  const placed = {
    mass,
    position: shape.position,
    rotation: shape.rotation ?? [0, 0, 0],
  }
  switch (shape.kind) {
    case 'ball': {
      return {
        ...placed,
        args: [shape.radius],
        shape: 'ball',
      }
    }
    case 'box': {
      const [x, y, z] = shape.size.map(side => side / 2)
      const {border = 0} = shape
      return border > 0 ? {
        ...placed,
        args: [x - border, y - border, z - border, border],
        shape: 'roundCuboid',
      } : {
        ...placed,
        args: [x, y, z],
        shape: 'cuboid',
      }
    }
    case 'capsule': {
      return {
        ...placed,
        args: [shape.length / 2, shape.radius],
        shape: 'capsule',
      }
    }
    case 'cylinder': {
      const {border = 0, height, radius} = shape
      return border > 0 ? {
        ...placed,
        args: [height / 2 - border, radius - border, border],
        shape: 'roundCylinder',
      } : {
        ...placed,
        args: [height / 2, radius],
        shape: 'cylinder',
      }
    }
  }
}

/** What a pickup is made of: its meshes, which own their geometries and materials, released together. */
export class PickupModel {
  constructor(readonly parts: ReadonlyArray<PickupPart>) {}

  dispose() {
    for (const {geometry, material} of this.parts) {
      geometry.dispose()
      material.dispose()
    }
  }
}

/**
 * A kind of prop that can be inspected, carried and thrown. Models and colliders use the same local coordinates; where, how large and how many to place belongs to the scene.
 */
export default abstract class Pickup {
  /** how fast its spin dies down by itself, as Rapier’s angular damping: Rapier knows no rolling resistance, so without it, a round body rolls on, or wobbles round on its rim like a spun coin, long after anything real comes to rest */
  readonly angularDamping: number = 0.5
  /** Whether it is checked against everything loose on its way while it moves fast, as Rapier’s `ccd`. Two bullets are never checked against each other, so what others are meant to land on must not be one. Walls, floors and whatever else is fixed stop it either way. */
  readonly bullet: boolean = true
  abstract readonly id: string
  /** how heavy it is, in kilograms */
  abstract readonly mass: number
  /** how far from its origin the camera orbits it while V is held */
  abstract readonly reach: number
  /**
   * What its body is made of, in its own frame: boxes, balls, capsules and cylinders roughly wrapping its meshes, which Rapier rests reliably wherever they lie.
   * Never a convex hull round its meshes: Rapier 0.21 lets one resting a flat face on a sloping floor of welded triangles, like the Exhibition’s ramp, fall right through it (`MeshSurfaceCollider`, whose `FIX_INTERNAL_EDGES` drops the contact), and a hull of many corners keeps a resting body creeping.
   */
  abstract readonly shapes: ReadonlyArray<PickupShape>
  abstract readonly title: string
  /** Whether it is attached to the scenery at the start, before its first pickup. */
  readonly type: 'dynamic' | 'fixed' = 'dynamic'

  /** Its shapes as Rapier builds them, which share its mass by how much room each takes up and how heavy it is for that. */
  get colliders() {
    const {shapes} = this
    const weights = shapes.map(shape => volumeOf(shape) * (shape.density ?? 1))
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    return shapes.map((shape, index) => colliderOf(shape, this.mass * weights[index] / total))
  }

  get propId() {
    return `prop-${this.id}`
  }

  /** Its colliders where it is placed `scale` times as large as it is modeled, around its origin: every length grows by the scale, and its mass with its volume. */
  collidersAt(scale: number) {
    return this.colliders.map(collider => ({
      ...collider,
      args: collider.args.map(length => length * scale),
      mass: collider.mass * scale ** 3,
      position: collider.position.map(coordinate => coordinate * scale),
    }) as PickupCollider)
  }

  /** Builds its meshes, in its own frame. */
  abstract createModel(detail: number): PickupModel
}
