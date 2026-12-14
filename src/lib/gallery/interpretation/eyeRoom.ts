import type {Vec3} from '#src/lib/gallery/types.ts'
import type {EyePlace, GazedWork} from './Gaze.ts'
import type {Collider} from '@dimforge/rapier3d-compat'
import type {RapierContext, RapierRigidBody} from '@react-three/rapier'
import type {Vector3Like} from 'three/webgpu'

import {Quaternion, Vector3} from 'three/webgpu'

/** the physics the eye asks for room, as `useRapier` has it */
type Physics = Pick<RapierContext, 'rapier' | 'world'>

/** where on the work the eye’s beam must reach from where it floats, as shares of the work’s half width and half height: its middle and its corners */
const beamTargets = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const
/** how far short of whoever watches the eye’s sight stops, in meters, so the capsule round the player’s eyes, 0.3 m in radius, doesn’t hide them from it */
const shortOfViewer = 0.5
const up = new Vector3(0, 1, 0)
/** Whether the collider stops anything: whether it is turned on and no sensor. */
const obstacle = (collider: Collider) => collider.isEnabled() && !collider.isSensor()
/**
 * Whether the curator’s eye has room at a place in front of the work hanging at `position`, facing the way `rotation` turns it, as the physics has it: nothing but sensors and the work’s `own` body, its frame’s, lies in the box the eye keeps within there, nor between where it floats and the work’s image, its middle and its corners, which its beam reaches for. Walls, ceilings, furniture, other works and the player all stand in the way.
 */
export default function eyeRoom({rapier, world}: Physics, position: Vec3, rotation: number, {height, imageDepth, width}: Pick<GazedWork, 'height' | 'imageDepth' | 'width'>, own?: RapierRigidBody) {
  const {placed, turn} = workSpace(position, rotation)
  return ({bounds, home}: EyePlace) => {
    const reach = bounds.getSize(new Vector3).multiplyScalar(0.5)
    if (world.intersectionWithShape(placed(bounds.getCenter(new Vector3)), turn, new rapier.Cuboid(reach.x, reach.y, reach.z), undefined, undefined, undefined, own, obstacle)) {
      return false
    }
    const from = placed(home.clone())
    return beamTargets.every(([x, y]) => {
      const way = placed(new Vector3(x * width / 2, y * height / 2, imageDepth)).sub(from)
      const length = way.length()
      return !world.castRay(new rapier.Ray(from, way.divideScalar(length)), length, true, undefined, undefined, undefined, own, obstacle)
    })
  }
}

/**
 * Whether the curator’s eye at `from` sees whoever watches at `to`, both in the space of the work hanging at `position`, facing the way `rotation` turns it, as the physics has it: nothing but sensors and the work’s `own` body stands between them, up to just short of whoever watches, whose own capsule would hide them. Asked every frame, it makes nothing new.
 */
export function eyeSight({rapier, world}: Physics, position: Vec3, rotation: number, own?: RapierRigidBody) {
  const {placed} = workSpace(position, rotation)
  const start = new Vector3
  const way = new Vector3
  const ray = new rapier.Ray(start, way)
  return (from: Vector3Like, to: Vector3Like) => {
    placed(start.copy(from))
    placed(way.copy(to)).sub(start)
    const length = way.length() - shortOfViewer
    if (length <= 0) {
      return true
    }
    way.normalize()
    return !world.castRay(ray, length, true, undefined, undefined, undefined, own, obstacle)
  }
}

/** How the work hanging at `position`, facing the way `rotation` turns it, lies in the world: its turn, and a function moving a point of its space where it lies in the world. */
function workSpace(position: Vec3, rotation: number) {
  const turn = new Quaternion
  turn.setFromAxisAngle(up, rotation)
  const origin = new Vector3(...position)
  return {
    turn,
    placed: (point: Vector3) => point.applyQuaternion(turn).add(origin),
  }
}
