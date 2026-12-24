import type Fusion from '#src/lib/gallery/fusion/Fusion.ts'
import type {Grip, GripVolume} from '#src/lib/gallery/fusion/grip.ts'
import type {SatelliteOrbit, SatellitePose} from '#src/lib/gallery/fusion/orbit.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {RapierRigidBody} from '@react-three/rapier'
import type {Camera, Object3D} from 'three/webgpu'

import {clamp} from 'math'
import {Box3, Matrix4, Mesh, Plane, Quaternion, Vector3} from 'three/webgpu'

import {frameBack} from '#src/frames/base/PortraitFrame.ts'
import {portraitFrame} from '#src/frames/index.ts'
import {useGallery} from '#src/lib/gallery.ts'
import {resultScale} from '#src/lib/gallery/fusion/climax.ts'
import {covers, drawOrder} from '#src/lib/gallery/fusion/drawOrder.ts'
import {gripMiddle, gripOf, meshGripVolume, portraitGripVolume} from '#src/lib/gallery/fusion/grip.ts'
import {handBack} from '#src/lib/gallery/fusion/handBack.ts'
import {fizzleRelease, satellitePhase, satellitePose} from '#src/lib/gallery/fusion/orbit.ts'
import {satelliteSize} from '#src/lib/gallery/fusion/portalFrame.ts'
import {growResult} from '#src/lib/gallery/fusion/resultGrowth.ts'
import portraitObjects from '#src/lib/gallery/portraitObjects.ts'

import {propObjects} from '../Scene/GrabbableProp.tsx'

/** something the portal holds and moves by the group inside its rigid body’s object, while its body is out of the physics */
type Held = {
  /** the group inside its rigid body’s object, which the fusion moves */
  group: Object3D
  id: string
  /** where it is this frame, in the world */
  pose: SatellitePose
  /** seconds into the fusion that it was handed back, after which it grows back to its size, from `releasedScale`, unless it is the work flipping out as the result, which its portrait grows */
  released?: number
  releasedScale: number
}
type Satellite = Held & {
  body: RapierRigidBody
  /** the box around all of it, in its own space */
  bounds: Box3
  /** whether the fusion used it up, which leaves it to vanish with its prop */
  consumed?: boolean
  kind: 'portrait' | 'prop' | 'work'
  orbit: SatelliteOrbit
  /** what of it a tether grips, see {@link gripOf} */
  volume: GripVolume
}

/** seconds a satellite takes to grow back to its size once it is handed back, unless it is the result, which its portrait grows as the feel has it */
const regrowth = 0.4
/** the largest side an orbiting prop shrinks to, in meters */
const propSize = 0.6
/** seconds after the result that the portal spits a prop back out, a beat later, below the result while it flips up and away */
const spitDelay = 0.1
/** the angular velocity a prop spat out of the portal tumbles off with, in radians per second around the world axes */
const spitSpin: Vec3 = [4, 3, 2]
const holderInverse = new Matrix4
const matrix = new Matrix4
const scaleVector = new Vector3
const offset = new Vector3
const tangentVector = new Vector3
const box = new Box3
const easeOutBack = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2
const poseOf = (object: Object3D) => {
  object.updateWorldMatrix(true, false)
  const position = new Vector3
  const quaternion = new Quaternion
  object.matrixWorld.decompose(position, quaternion, scaleVector)
  return {
    position,
    quaternion,
  }
}
/** a stable pseudo-random unit vector for the id, which a prop tumbles around */
const tumbleAxis = (id: string) => {
  let hash = 2_166_136_261
  for (const character of id) {
    hash = Math.imul(hash ^ character.codePointAt(0)!, 16_777_619) >>> 0
  }
  const turn = hash / 4_294_967_296 * Math.PI * 2
  const axis = new Vector3(Math.cos(turn), 0.8, Math.sin(turn))
  return axis.normalize()
}
/** Has the meshes of a glass orb draw in the given order. */
const orderGlass = (group: Object3D, order: number) => group.traverse(child => {
  child.renderOrder = order
})
/** Has the meshes of a solid satellite draw after the room while the portal holds it, so the copy its lens has of the room goes without it, and along with the room again after. What has an order of its own keeps it. */
const orderSolid = (group: Object3D, held: boolean) => {
  const [from, to] = held ? [0, drawOrder.solid] : [drawOrder.solid, 0]
  group.traverse(child => {
    // The order of a group would come before that of everything outside it.
    if (child instanceof Mesh && child.renderOrder === from) {
      child.renderOrder = to
    }
  })
}
/** Grows what the portal handed back to its size, from the scale it had then, overshooting a little. */
function regrow({group, released = 0, releasedScale}: Held, elapsed: number) {
  group.scale.setScalar(releasedScale + (1 - releasedScale) * easeOutBack(clamp((elapsed - released) / regrowth, 0, 1)))
}

/**
 * The work and what was thrown into it while they orbit a fusion’s portal. The fusion moves each by the group inside its rigid body’s object, whose body is out of the physics meanwhile, and hands it back when it is done with it.
 * The work returns to its wall when the fusion fails or is aborted and flips out of the portal as the result otherwise; a loose work thrown into it is spat out on failure and consumed on success; a prop is spat back out, unless a success consumes it, like an orb.
 * What a success leaves of a prop it consumes, like a themed orb’s clear glass, the portal holds hidden in its middle from the moment it enters the world, and spits it out after the result in the prop’s stead.
 */
export default class Satellites {
  /** where each satellite is in the world this frame, by its orbit’s index, for the tethers and the trails; empty once it is handed back */
  readonly centers: Array<Vector3 | undefined> = []
  private readonly fusion: Fusion
  /** where a tether grips each satellite, by its orbit’s index, made as first asked for */
  private readonly grips: Array<Grip | undefined> = []
  private list?: Array<Satellite>
  /** what a success leaves of the prop it consumes, once it entered the world */
  private remains?: Held

  constructor(fusion: Fusion) {
    this.fusion = fusion
  }

  /** Hands back whatever is still held: the work snaps back to its wall, the rest drops where it is, and the remains of a consumed prop are spat out right away, unless the fusion leaves none. */
  dispose() {
    const {remains} = this
    if (remains) {
      if (remains.released === undefined && this.leavesRemains()) {
        this.spit(remains)
      }
      if (remains.released === undefined) {
        // It leaves the world with the fusion that didn’t use the prop up, unseen.
        remains.group.visible = false
      } else {
        remains.group.scale.setScalar(1)
      }
    }
    for (const satellite of this.list ?? []) {
      if (!satellite.orbit.glass) {
        orderSolid(satellite.group, false)
      }
      // Gone with its prop, invisible in the portal’s middle until then, or the result, which its portrait grows on.
      if (satellite.consumed || satellite.kind === 'work' && satellite.released !== undefined) {
        continue
      }
      if (satellite.released === undefined && satellite.kind !== 'work') {
        this.handBack(satellite, [0, 0, 0], [0, 0, 0])
      }
      if (satellite.kind === 'work' && satellite.released === undefined) {
        satellite.group.position.set(0, 0, 0)
        satellite.group.quaternion.identity()
      }
      satellite.group.scale.setScalar(1)
    }
    this.list = []
  }

  /** Where a tether from `from` grips the satellite of orbit `index` as it is this frame, see {@link gripOf}, or nothing while it isn’t held or the line misses it. */
  grip(index: number, from: Vector3) {
    const satellite = this.held(index)
    if (!satellite) {
      return
    }
    this.grips[index] ??= {
      entry: new Plane,
      knot: new Vector3,
      toLocal: new Matrix4,
      unit: 1,
      volume: satellite.volume,
    }
    return gripOf(satellite.group, satellite.volume, from, this.grips[index])
  }

  /** the satellite of orbit `index` while the portal still holds it */
  held(index: number) {
    const satellite = this.orbiting(index)
    return satellite && satellite.released === undefined && !satellite.consumed ? satellite : undefined
  }

  /** Draws a glass orb over the portal’s lens, unless the disc, `radius` meters around `center`, covers it for the camera, and what is solid ahead of the lens but after the room. */
  layer(camera: Camera | undefined, center: Vector3, radius: number) {
    for (const {group, orbit, pose, released} of this.list ?? []) {
      if (!orbit.glass) {
        orderSolid(group, released === undefined)
      } else if (released === undefined) {
        orderGlass(group, camera && covers(camera, center, radius, pose.position) ? drawOrder.covered : drawOrder.glass)
      }
    }
  }

  /** The middle of what a tether grips of the satellite of orbit `index` as it is this frame, in the world, see {@link gripMiddle}, or nothing while it isn’t held. */
  middle(index: number, out: Vector3) {
    const satellite = this.held(index)
    return satellite && gripMiddle(satellite.group, satellite.volume, out)
  }

  /** the satellite of orbit `index`, also once the portal has handed it back */
  orbiting(index: number) {
    return this.list?.find(candidate => candidate.orbit.index === index)
  }

  /** Where the satellite of orbit `index` is `elapsed` seconds into the fusion, as far as is known by now, or nothing once the portal hands it back. */
  poseAt(index: number, elapsed: number, out: SatellitePose) {
    const satellite = this.orbiting(index)
    const {emergedAt} = this.fusion
    if (!satellite || emergedAt !== undefined && elapsed >= emergedAt || this.spatOut(satellite, elapsed)) {
      return
    }
    return this.locate(satellite, elapsed, out)
  }

  /** The box around the solid satellite of orbit `index` as it is this frame, for the portal’s lens to spare, see `held` of `PortalCore`: none for a glass orb, which draws after the lens. */
  solid(index: number, toLocal: Matrix4, extent: Vector3) {
    const satellite = this.held(index)
    if (!satellite || satellite.orbit.glass) {
      extent.setScalar(0)
      return
    }
    const {bounds, group} = satellite
    group.updateWorldMatrix(true, false)
    toLocal.copy(group.matrixWorld).invert().premultiply(matrix.makeTranslation(bounds.getCenter(offset).negate()))
    // Leave a little room for how the warp and the antialiasing move its edges.
    bounds.getSize(extent).multiplyScalar(0.5).addScalar(0.02)
  }

  /** Moves every satellite to where it is `elapsed` seconds into the fusion and hands back those whose time has come. */
  update(elapsed: number) {
    const {fusion} = this
    const {frame} = fusion
    this.list ??= this.seize()
    for (const satellite of this.list) {
      if (satellite.consumed) {
        continue
      }
      if (satellite.kind === 'portrait' && portraitObjects.get(satellite.id)?.group !== satellite.group) {
        // The result replaced it.
        satellite.released ??= elapsed
      }
      if (satellite.released !== undefined) {
        this.centers[satellite.orbit.index] = undefined
        if (satellite.kind !== 'work') {
          regrow(satellite, elapsed)
        }
        continue
      }
      this.locate(satellite, elapsed, satellite.pose)
      if (this.spatOut(satellite, elapsed)) {
        // Spat out of the dying portal to its side, and up a little.
        this.place(satellite)
        const [nx, , nz] = frame.normal
        const [tx, , tz] = frame.tangent
        const side = Math.sign(offset.subVectors(satellite.pose.position, offset.fromArray(frame.center)).dot(tangentVector.fromArray(frame.tangent))) || 1
        this.handBack(satellite, [tx * side * 1.7 + nx * 0.3, 1.7, tz * side * 1.7 + nz * 0.3], [3, 2, -2.5], elapsed)
        continue
      }
      if (fusion.emergedAt !== undefined) {
        if (satellite.kind === 'work' && this.launched(satellite)) {
          // The result flips out: the physics has its body at the portal now, so the group returns to it, as big as the feel has the result flip out, and its portrait grows it to its size from this frame on.
          satellite.group.position.set(0, 0, 0)
          satellite.group.quaternion.identity()
          satellite.released = elapsed
          satellite.group.scale.setScalar(resultScale(0))
          growResult(satellite.id)
          continue
        }
        if (satellite.kind === 'prop' && fusion.spec.partner.consumed) {
          // It spiraled into the portal for good and leaves the world, which the director has taken it out of.
          satellite.consumed = true
          this.centers[satellite.orbit.index] = undefined
          continue
        }
        if (satellite.kind === 'prop' && elapsed >= fusion.emergedAt + spitDelay) {
          this.spit(satellite, elapsed)
          continue
        }
      }
      this.place(satellite)
      this.centers[satellite.orbit.index] = satellite.pose.position
    }
    this.updateRemains(elapsed)
  }

  private handBack(satellite: Satellite, velocity: Vec3, spin: Vec3, elapsed?: number) {
    satellite.released = elapsed ?? Number.NEGATIVE_INFINITY
    satellite.releasedScale = satellite.group.scale.x
    if (satellite.kind === 'prop') {
      if (satellite.orbit.glass) {
        orderGlass(satellite.group, drawOrder.covered)
      }
      propObjects.get(satellite.id)?.unleash(velocity, spin)
      return
    }
    // A loose work removed meanwhile, like one the result replaced, has nothing left to hand back.
    if (portraitObjects.get(satellite.id)?.group === satellite.group) {
      handBack(satellite.body, satellite.group, velocity, spin)
    }
  }

  /** Knocks the satellite out from the portal and shakes it, `since` seconds after the player broke the fusion off, which dies down within a second. */
  private jolt({orbit}: Satellite, since: number, pose: SatellitePose) {
    // out by up to 7 cm, an eighth of a second after
    const knock = 1.44 * since * Math.exp(-since * 8)
    const shake = 0.05 * Math.exp(-since * 5)
    offset.subVectors(pose.position, offset.fromArray(this.fusion.frame.center)).normalize()
    pose.position.addScaledVector(offset, knock).add(offset.set(Math.sin(since * 61 + orbit.index * 2), Math.sin(since * 53 + orbit.index), Math.sin(since * 67 + orbit.index * 3)).multiplyScalar(shake))
  }

  /** Whether the result’s body has left the work’s spot on the wall for the portal. */
  private launched(satellite: Satellite) {
    const holder = satellite.group.parent
    if (!holder || !satellite.orbit.home) {
      return true
    }
    holder.updateWorldMatrix(true, false)
    return offset.setFromMatrixPosition(holder.matrixWorld).distanceTo(satellite.orbit.home.position) > 0.3
  }

  /** Whether the fusion leaves the remains of the prop it consumes in the world: once its result is out, if the director kept them, as the success did use the prop up. */
  private leavesRemains() {
    const id = this.fusion.spec.partner.remains
    return this.fusion.emergedAt !== undefined && useGallery.getState().remains.some(remains => remains.id === id)
  }

  /** Where the satellite is `elapsed` seconds into the fusion, shaken once the player broke that off. */
  private locate(satellite: Satellite, elapsed: number, out: SatellitePose) {
    const {canceledAt, frame, outcome, timing} = this.fusion
    satellitePose(frame, timing, satellite.orbit, elapsed, outcome, out)
    if (canceledAt !== undefined && elapsed >= canceledAt) {
      this.jolt(satellite, elapsed - canceledAt, out)
    }
    return out
  }

  /** Moves the group to its pose in the world, through its rigid body’s object. */
  private place({group, pose}: Held) {
    matrix.compose(pose.position, pose.quaternion, scaleVector.setScalar(Math.max(pose.scale, 1e-4)))
    const holder = group.parent
    if (holder) {
      holder.updateWorldMatrix(true, false)
      matrix.premultiply(holderInverse.copy(holder.matrixWorld).invert())
    }
    matrix.decompose(group.position, group.quaternion, group.scale)
  }

  /** Takes hold of the work and what was thrown into it, as they are now. */
  private seize() {
    const {spec} = this.fusion
    const list: Array<Satellite> = []
    const portraits = useGallery.getState().portraits
    const add = (kind: Satellite['kind'], id: string, body: RapierRigidBody, group: Object3D, scale: number, volume: GripVolume, bounds = volume.box, tumble?: Vector3) => {
      const start = poseOf(group)
      const index = kind === 'work' ? 0 : 1
      list.push({
        kind,
        id,
        body,
        group,
        volume,
        bounds,
        orbit: {
          index,
          glass: kind === 'prop' && !!spec.partner.orb,
          phase: satellitePhase(index),
          scale,
          start,
          home: kind === 'work' ? start : undefined,
          tumble,
        },
        pose: {
          position: new Vector3,
          quaternion: new Quaternion,
          scale: 1,
        },
        releasedScale: 1,
      })
    }
    const portraitScale = (id: string) => {
      const portrait = portraits.find(candidate => candidate.id === id)
      return portrait ? Math.min(1, satelliteSize / (Math.max(portrait.width, portrait.height) + portraitFrame(portrait.frame).reach * 2)) : 1
    }
    /** a work with its frame */
    const portraitBounds = (id: string) => {
      const portrait = portraits.find(candidate => candidate.id === id)
      if (!portrait) {
        return
      }
      const {front, reach} = portraitFrame(portrait.frame)
      const corner = new Vector3(portrait.width / 2 + reach, portrait.height / 2 + reach, front)
      return new Box3(new Vector3(-corner.x, -corner.y, frameBack), corner)
    }
    /** what of a work a tether grips: its frame between the backing board and the image, recessed behind the work’s middle */
    const portraitVolume = (id: string, group: Object3D) => {
      const portrait = portraits.find(candidate => candidate.id === id)
      return portrait ? portraitGripVolume(portrait.width, portrait.height, portraitFrame(portrait.frame)) : meshGripVolume(group)
    }
    const work = portraitObjects.get(spec.work.id)
    if (work) {
      add('work', spec.work.id, work.body, work.group, portraitScale(spec.work.id), portraitVolume(spec.work.id, work.group), portraitBounds(spec.work.id))
    }
    const {partner} = spec
    if (partner.kind === 'portrait') {
      const portrait = portraitObjects.get(partner.id)
      if (portrait) {
        add('portrait', partner.id, portrait.body, portrait.group, portraitScale(partner.id), portraitVolume(partner.id, portrait.group), portraitBounds(partner.id))
      }
    } else {
      const prop = propObjects.get(partner.id)
      // The player may have caught it again already.
      if (prop?.seize()) {
        box.setFromObject(prop.group)
        const size = Math.max(...box.getSize(offset))
        add('prop', partner.id, prop.body, prop.group, Math.min(1, propSize / Math.max(size, 1e-3)), meshGripVolume(prop.group), undefined, tumbleAxis(partner.id))
      }
    }
    return list
  }

  /** Whether the dying portal of a failed fusion has spat it out by then, which it does with all but the work. */
  private spatOut({kind}: Satellite, elapsed: number) {
    const {outcome, timing} = this.fusion
    return outcome?.kind === 'failure' && kind !== 'work' && elapsed >= outcome.at + fizzleRelease * timing.fizzle
  }

  /** Spits what it holds out of the portal toward the room, a little to the side, below the result’s flight, `elapsed` seconds into the fusion, or right away. */
  private spit(held: Held, elapsed?: number) {
    const {center, normal: [nx, , nz], tangent: [tx, , tz]} = this.fusion.frame
    held.pose.position.fromArray(center).add(offset.set(nx * 0.45, -0.25, nz * 0.45))
    held.pose.scale = 0.05
    this.place(held)
    held.released = elapsed ?? Number.NEGATIVE_INFINITY
    held.releasedScale = held.group.scale.x
    propObjects.get(held.id)?.unleash([nx * 2.4 + tx * 0.9, 1.6, nz * 2.4 + tz * 0.9], spitSpin)
  }

  /**
   * Holds the remains of the prop a success consumes in the portal’s middle once they entered the world, held by the portal from the start, too small to cover a pixel but drawn, so their pipelines compile while the portal brews.
   * Once the result is out, they flip out in the prop’s stead, as a prop that wasn’t consumed would; a fusion that didn’t use the prop up never shows them, as the director takes them out of the world again.
   */
  private updateRemains(elapsed: number) {
    const {emergedAt, frame, spec} = this.fusion
    const id = spec.partner.remains
    if (!id) {
      return
    }
    if (!this.remains) {
      const prop = propObjects.get(id)
      if (!prop?.seized()) {
        return
      }
      this.remains = {
        id,
        group: prop.group,
        pose: {
          position: new Vector3(...frame.center),
          quaternion: new Quaternion,
          scale: 0,
        },
        releasedScale: 1,
      }
      this.place(this.remains)
      prop.group.visible = true
    }
    const {remains} = this
    if (remains.released !== undefined) {
      regrow(remains, elapsed)
      return
    }
    if (emergedAt !== undefined && elapsed >= emergedAt + spitDelay && this.leavesRemains()) {
      this.spit(remains, elapsed)
      return
    }
    this.place(remains)
  }
}
