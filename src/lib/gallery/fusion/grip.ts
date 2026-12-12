import type PortraitFrame from '#src/frames/base/PortraitFrame.ts'
import type {Object3D, Plane} from 'three/webgpu'

import {Box3, InstancedMesh, Matrix4, Mesh, Sphere, Vector3} from 'three/webgpu'

import {frameBack} from '#src/frames/base/PortraitFrame.ts'

/** what of something a tether can grip, in its own space: inside a box and, if given, inside a sphere too */
export type GripVolume = {
  box: Box3
  sphere?: Sphere
}
/** where a tether grips something, which it enters through one face of its volume and never shows through another */
export type Grip = {
  /** the face of the volume the line from the portal enters it through, in its space, facing the portal */
  entry: Plane
  /** where its knot sits, in the world: halfway between the face the line from the portal enters the volume through and the face it would leave it through, so inside it */
  knot: Vector3
  /** from the world into the space of what it grips */
  toLocal: Matrix4
  /** how many meters a unit of that space is long */
  unit: number
  volume: GripVolume
}

const portal = new Vector3
const aim = new Vector3
const direction = new Vector3
const offset = new Vector3
const facing = new Vector3
const relative = new Matrix4
const part = new Box3
const partSphere = new Sphere

/**
 * Where a tether from `from` grips `object` by its `volume`, along the line from `from` through the middle of the volume, which it so always meets, rather than through the object’s own middle, which a work has in front of its image, see {@link Grip}. Nothing for an empty volume.
 */
export function gripOf(object: Object3D, volume: GripVolume, from: Vector3, out: Grip) {
  const {box, sphere} = volume
  if (box.isEmpty()) {
    return
  }
  // Something moved it since it was last drawn.
  object.updateWorldMatrix(true, false)
  out.toLocal.copy(object.matrixWorld).invert()
  out.unit = object.matrixWorld.getMaxScaleOnAxis()
  out.volume = volume
  portal.copy(from).applyMatrix4(out.toLocal)
  // from the portal through the volume’s middle, in units of its space from the portal
  direction.subVectors(box.getCenter(aim), portal)
  if (direction.lengthSq() < 1e-12) {
    return
  }
  direction.normalize()
  let entry = Number.NEGATIVE_INFINITY
  let exit = Number.POSITIVE_INFINITY
  for (const axis of ['x', 'y', 'z'] as const) {
    const step = direction[axis]
    if (Math.abs(step) < 1e-9) {
      continue
    }
    exit = Math.min(exit, ((step > 0 ? box.max : box.min)[axis] - portal[axis]) / step)
    const near = ((step > 0 ? box.min : box.max)[axis] - portal[axis]) / step
    if (near <= entry) {
      continue
    }
    entry = near
    facing.set(0, 0, 0)[axis] = -Math.sign(step)
  }
  if (sphere) {
    offset.subVectors(portal, sphere.center)
    const closest = -offset.dot(direction)
    const spread = Math.sqrt(Math.max(0, closest ** 2 - offset.lengthSq() + sphere.radius ** 2))
    exit = Math.min(exit, closest + spread)
    if (closest - spread > entry) {
      entry = closest - spread
      facing.copy(portal).addScaledVector(direction, entry).sub(sphere.center).normalize()
    }
  }
  if (entry >= exit) {
    return
  }
  out.entry.setFromNormalAndCoplanarPoint(facing, offset.copy(portal).addScaledVector(direction, entry))
  out.knot.copy(portal).addScaledVector(direction, (entry + exit) / 2).applyMatrix4(object.matrixWorld)
  return out
}

/** The middle of `object`’s `volume` in the world, which lies inside it even where the object’s own middle doesn’t, like a work’s in front of its image: where a trail streaming from it has its head. */
export function gripMiddle(object: Object3D, volume: GripVolume, out: Vector3) {
  // Something moved it since it was last drawn.
  object.updateWorldMatrix(true, false)
  return volume.box.getCenter(out).applyMatrix4(object.matrixWorld)
}

/** The volume of what `object` draws, in its own space: the box around its meshes and the sphere around that box’s middle that holds them, which is the object itself for a ball, like an orb. */
export function meshGripVolume(object: Object3D): GripVolume {
  object.updateWorldMatrix(true, true)
  const toLocal = object.matrixWorld.clone().invert()
  const box = new Box3
  const parts: Array<Sphere> = []
  object.traverseVisible(child => {
    if (!(child instanceof Mesh)) {
      return
    }
    relative.multiplyMatrices(toLocal, child.matrixWorld)
    // An instanced mesh bounds all of its instances.
    const bounded = child instanceof InstancedMesh ? child : (child as Mesh).geometry
    if (!bounded.boundingBox) {
      bounded.computeBoundingBox()
    }
    if (!bounded.boundingSphere) {
      bounded.computeBoundingSphere()
    }
    box.union(part.copy(bounded.boundingBox!).applyMatrix4(relative))
    parts.push(partSphere.copy(bounded.boundingSphere!).applyMatrix4(relative).clone())
  })
  if (box.isEmpty()) {
    return {box}
  }
  const center = box.getCenter(new Vector3)
  return {
    box,
    sphere: new Sphere(center, Math.max(...parts.map(({center: middle, radius}) => middle.distanceTo(center) + radius))),
  }
}

/** The volume of a work of `width` × `height` meters in `frame`, in its own space: from its backing board to its image, which lies recessed into the frame behind the work’s middle, as wide and high as the image, so a tether gripping it never reaches out in front of the image. */
export function portraitGripVolume(width: number, height: number, frame: PortraitFrame): GripVolume {
  return {
    box: new Box3(new Vector3(-width / 2, -height / 2, frameBack), new Vector3(width / 2, height / 2, frame.imageDepth)),
  }
}
