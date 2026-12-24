import type {SatellitePose} from './orbit.ts'
import type {PortalFrame} from './portalFrame.ts'
import type {FusionTiming} from './timing.ts'
import type {Writer} from './trails/Trace.ts'

import {clamp, fade} from 'math'
import {Matrix4, Object3D, Plane, Quaternion, Vector3} from 'three/webgpu'

import {gripOf} from './grip.ts'
import {introTether} from './intro.ts'
import LimpRope from './LimpRope.ts'
import {suckedIn} from './snap.ts'
import {bowAhead, orbitAxis} from './tetherBow.ts'

/** where the satellite is at a moment of the fusion, as far as it is known by then, or nothing once the portal has handed it back */
export type Path = (elapsed: number, out: SatellitePose) => SatellitePose | undefined

/** how many points the limp half is laid out along */
export const nodes = 17
/** how many moments of it are kept a second, and how many steps it takes from one to the next */
const kept = 240
const steps = 3
/** how much longer the limp half gets as the twist runs out of its threads, as a share of its length, and how fast, a second */
const unwinding = 0.4
const unwound = 7
/** how far the portal’s disc swells on the landing beat, as a share of its radius, which hides what is left of the tether in front of it */
const swollen = 1.35
/** how fast its loose end recoils toward the satellite and how far that whips to the side, in meters per second */
const recoil = 6
const lash = 5
/** how strongly the air stirs its loose end, in meters per second */
const stirred = 0.5
/** how close it comes to the floor, the wall and the ceiling, in meters */
const spare = 0.03
/** how long the stretches are that its lengths are measured by, as a share of the tether */
const measured = 1 / 128
/** how fast the turn of the whirl runs down in the portal’s half, a second */
const windingDown = 8
const between = new Vector3
const corner = new Vector3

/**
 * A tether after the landing beat has snapped it in the middle: the portal sucks its half back in, still turning, while the half that holds the satellite goes limp and trails it like a tail, falling, swinging and slowly dissolving from its loose end.
 * The limp half is worked out in steps of a fixed length along the satellite’s path, only as far as it has been looked at, and kept, so a moment looks the same however the playhead got there.
 */
export default class SnappedTether {
  /** how far the beads had run along it as it snapped, in radians of their pattern */
  readonly flow: number
  /** how long the limp half is as it snaps, in meters */
  readonly length: number
  /** which share of the limp half usually stays inside what it holds, out of sight */
  readonly root: number
  /** where it snapped, as a share of the way from the satellite to the portal */
  readonly torn: number
  private readonly axis = new Vector3
  private readonly control = new Vector3
  /** where it is held, in the satellite’s own space */
  private readonly held = new Vector3
  /** the frame of a work that the limp half is tied inside of, which only lets it out over its edges: half its width and height, in meters, and how far off its middle it is tied */
  private readonly inside?: {
    height: number
    width: number
    x: number
    y: number
  }
  private readonly knot = new Vector3
  private readonly last: number
  /** the latest moment worked out */
  private latest = 0
  /** whether the portal handed the satellite back, which flies off without it */
  private loose = false
  private readonly normal = new Vector3
  private readonly pose: SatellitePose = {
    position: new Vector3,
    quaternion: new Quaternion,
    scale: 1,
  }
  /** where every point of it is, for every moment kept */
  private readonly record: Float32Array
  private readonly right = new Vector3
  private readonly rope: LimpRope
  private readonly spin: number
  private readonly stand = new Object3D
  private readonly upward = new Vector3
  /** how much of it lies inside what it holds, for every moment kept, in meters */
  private readonly within: Float32Array

  constructor(private readonly frame: PortalFrame, private readonly timing: FusionTiming, private readonly holding: Writer, private readonly path: Path, readonly linger: number) {
    const {center: [x, y, z], normal: [nx, ny, nz]} = frame
    const {orbit, volume} = holding
    /** the two whip off to opposite sides */
    const side = orbit.index % 2 ? 1 : -1
    orbitAxis(frame, this.axis)
    const portal = new Vector3(x, y, z)
    // How it still was right before the snap, and a moment sooner.
    const [soon, sooner] = [1e-5, 1 / 480]
    const [knotBefore, controlBefore] = [new Vector3, new Vector3]
    this.whole(sooner, knotBefore, controlBefore)
    const entry = this.whole(soon, this.knot, this.control)
    const {control, knot, stand} = this
    this.spin = knot.clone().sub(portal).angleTo(knotBefore.clone().sub(portal)) / (sooner - soon)
    const toLocal = stand.matrixWorld.clone().invert()
    const heading = control.clone().sub(knot).normalize()
    const [last, next] = [knot.clone(), new Vector3]
    this.held.copy(knot).applyMatrix4(toLocal)
    // How far it runs through what it holds before it comes out toward the portal.
    const facing = entry.normal.dot(next.copy(heading).transformDirection(toLocal))
    const deep = Math.abs(facing) < 1e-3 ? 0 : Math.max(0, -entry.distanceToPoint(this.held) / facing) * stand.scale.x
    const along = (from: Vector3, corners: Vector3, share: number, out: Vector3) => out.set(0, 0, 0).addScaledVector(from, (1 - share) ** 2).addScaledVector(corners, 2 * share * (1 - share)).addScaledVector(portal, share ** 2)
    const reached = [0]
    for (let share = measured; share <= 1; share += measured) {
      along(knot, control, share, next)
      reached.push(reached.at(-1)! + next.distanceTo(last))
      last.copy(next)
    }
    /** which share of the tether lies `meters` from the satellite */
    const shareAt = (meters: number) => {
      const after = Math.max(1, reached.findIndex(length => length >= meters - 1e-9))
      return (after - 1 + (meters - reached[after - 1]) / Math.max(1e-9, reached[after] - reached[after - 1])) * measured
    }
    const whole = reached.at(-1)!
    const within = Math.min(orbit.tumble ? (volume.sphere?.radius ?? 0) * stand.scale.x : deep, whole * 0.4)
    // Halfway along what shows of it, from the satellite to the disc.
    this.length = (within + whole - frame.radius * swollen) / 2
    this.torn = shareAt(this.length)
    this.rope = new LimpRope(nodes, {
      floor: frame.floor + spare,
      ceiling: (frame.ceiling ?? Infinity) - spare,
      wall: [nx, ny, nz, frame.wall - spare - nx * x - ny * y - nz * z],
    })
    const {points, speeds} = this.rope
    for (let i = 0; i < nodes; i++) {
      const share = i / (nodes - 1)
      const drawn = shareAt(share * this.length)
      along(knot, control, drawn, last).toArray(points, i * 3)
      last.sub(along(knotBefore, controlBefore, drawn, next)).divideScalar(sooner - soon)
        .addScaledVector(heading, -recoil * share)
        .addScaledVector(this.axis, lash * side * Math.sin(Math.PI * 1.5 * share))
        .toArray(speeds, i * 3)
    }
    if (!orbit.tumble) {
      const scale = stand.scale.x
      this.inside = {
        height: (volume.box.max.y - volume.box.min.y) / 2 * scale,
        width: (volume.box.max.x - volume.box.min.x) / 2 * scale,
        x: this.held.x * scale,
        y: this.held.y * scale,
      }
    }
    this.last = Math.ceil(linger * kept) + 2
    this.flow = introTether(orbit.index, timing.intro - soon, timing)?.flow ?? 0
    this.root = clamp((this.inside ? Math.min(this.inside.width, this.inside.height) : within) / this.length / (1 + unwinding), 0, 0.8)
    this.record = new Float32Array((this.last + 1) * nodes * 3)
    this.within = new Float32Array(this.last + 1)
    this.within.fill(within)
    this.keep(0)
  }

  /** Where point `node` of the limp half is `age` seconds after the snap, between two points too. */
  at(node: number, age: number, out: Vector3) {
    const {last, record} = this
    const moment = clamp(age * kept, 0, last)
    const [before, near] = [Math.min(Math.floor(moment), last - 1), clamp(Math.floor(node), 0, nodes - 2)]
    while (this.latest <= before) {
      this.work()
    }
    const [later, farther] = [moment - before, node - near]
    const from = (before * nodes + near) * 3
    const read = (axis: number) => {
      const here = record[from + axis] + (record[from + nodes * 3 + axis] - record[from + axis]) * later
      const next = record[from + 3 + axis] + (record[from + nodes * 3 + 3 + axis] - record[from + 3 + axis]) * later
      return here + (next - here) * farther
    }
    return out.set(read(0), read(1), read(2))
  }

  /** Which share of the limp half lies inside what it holds `age` seconds after the snap. */
  buried(age: number) {
    const moment = clamp(Math.round(age * kept), 0, this.last)
    while (this.latest < moment) {
      this.work()
    }
    return Math.min(this.within[moment] / this.lengthAt(age), 1)
  }

  /** How long the limp half is `age` seconds after the snap, in meters. */
  lengthAt(age: number) {
    return this.length * (1 + unwinding * (1 - Math.exp(-age * unwound)))
  }

  /** The portal’s half `age` seconds after the snap, or nothing once it is sucked in: `from` where it is torn, how far it is off the straight line halfway, `bow`, and, returned, how much of the tether is gone from the satellite on, as a share of its length. */
  portalHalf(age: number, from: Vector3, bow: Vector3) {
    if (age < 0 || age >= suckedIn) {
      return
    }
    const {axis, control, frame, knot, spin, torn} = this
    const portal = between.fromArray(frame.center)
    // It whips round with the portal before that yanks it in.
    const gone = torn + (1 - torn) * (age / suckedIn) ** 2.2
    const turned = -spin * (1 - Math.exp(-age * windingDown)) / windingDown
    // The rest of a parabola is one too.
    corner.lerpVectors(control, portal, gone)
    from.lerpVectors(knot, control, gone).lerp(corner, gone)
    // Its loose end falls behind as the portal turns on.
    bow.addVectors(from, portal).multiplyScalar(-0.5).add(corner).multiplyScalar(0.5 - 0.85 * fade(age / suckedIn)).applyAxisAngle(axis, turned)
    from.sub(portal).applyAxisAngle(axis, turned).add(portal)
    return gone
  }

  /** How far it is from where it is tied inside a work to the edge of the frame it heads for, along pieces of a length, in meters. */
  private edge(piece: number) {
    const {inside, right, rope: {points}, upward} = this
    if (!inside) {
      return this.within[0]
    }
    const ahead = Math.max(1, Math.round(Math.min(inside.width, inside.height) * 0.7 / piece)) * 3
    const along = (axis: Vector3) => (points[ahead] - points[0]) * axis.x + (points[ahead + 1] - points[1]) * axis.y + (points[ahead + 2] - points[2]) * axis.z
    const [x, y] = [along(right), along(upward)]
    const long = Math.max(1e-6, Math.hypot(x, y))
    return Math.min((inside.width - inside.x * Math.sign(x)) * long / Math.max(1e-6, Math.abs(x)), (inside.height - inside.y * Math.sign(y)) * long / Math.max(1e-6, Math.abs(y)), (nodes - 1) * piece)
  }

  private keep(moment: number) {
    this.record.set(this.rope.points, moment * nodes * 3)
    this.latest = moment
  }

  /** Has the satellite stand where it is `elapsed` seconds into the fusion, unless the portal has handed it back by then. */
  private place(elapsed: number) {
    const pose = this.path(elapsed, this.pose)
    if (!pose) {
      return false
    }
    this.stand.position.copy(pose.position)
    this.stand.quaternion.copy(pose.quaternion)
    this.stand.scale.setScalar(Math.max(pose.scale, 1e-4))
    this.stand.updateMatrixWorld(true)
    return true
  }

  /** Lays the tether out as it still was `before` seconds ahead of the snap: `knot` where it held the satellite and `corners` where the lines meet that it left both along. Returns the face of the satellite it entered through. */
  private whole(before: number, knot: Vector3, corners: Vector3) {
    const {frame, holding: {orbit, volume}, stand, timing} = this
    const elapsed = timing.intro - before
    const portal = new Vector3(...frame.center)
    this.place(elapsed)
    const share = introTether(orbit.index, elapsed, timing)?.bow ?? 0
    const bow = bowAhead(frame, stand.position, portal, share, new Vector3)
    const grip = gripOf(stand, volume, corners.addVectors(portal, stand.position).multiplyScalar(0.5).addScaledVector(bow, 2), {
      entry: new Plane,
      knot,
      toLocal: new Matrix4,
      unit: 1,
      volume,
    })
    if (!grip) {
      knot.copy(stand.position)
    }
    bowAhead(frame, knot, portal, share, bow)
    corners.addVectors(knot, portal).multiplyScalar(0.5).addScaledVector(bow, 2)
    return grip?.entry ?? new Plane
  }

  /** Works out the next moment. */
  private work() {
    const {holding: {orbit}, held, rope, stand, timing} = this
    const {points, speeds} = rope
    const moment = this.latest + 1
    const seconds = 1 / kept / steps
    const [x, y, z] = points
    this.loose ||= !this.place(timing.intro + moment / kept)
    const to = corner.copy(held).applyMatrix4(stand.matrixWorld)
    stand.matrixWorld.extractBasis(this.right, this.upward, this.normal)
    for (const axis of [this.right, this.upward, this.normal]) {
      axis.normalize()
    }
    const count = this.loose ? 0 : 1
    if (this.inside) {
      // It lies in the frame up to the edge, never through the image or the backing board.
      this.normal.toArray(rope.flat.normal)
      rope.flat.count = this.loose ? 0 : Math.ceil(this.within[this.latest] / this.lengthAt(this.latest / kept) * (nodes - 1))
    }
    for (let sub = 1; sub <= steps; sub++) {
      const age = (moment - 1 + sub / steps) / kept
      if (count) {
        const share = sub / steps
        speeds[0] = (x + (to.x - x) * share - points[0]) / seconds
        speeds[1] = (y + (to.y - y) * share - points[1]) / seconds
        speeds[2] = (z + (to.z - z) * share - points[2]) / seconds
        for (let axis = 0; axis < 3; axis++) {
          points[axis] += speeds[axis] * seconds
        }
      }
      rope.step(seconds, this.lengthAt(age) / (nodes - 1), count, stirred * Math.sin(age * 3.1 + orbit.index * 2), stirred * Math.cos(age * 2.3 + orbit.index))
    }
    // At first it comes out where it always has.
    this.within[moment] = this.within[0] + (this.edge(this.lengthAt(moment / kept) / (nodes - 1)) - this.within[0]) * fade(clamp(moment / kept / 0.2, 0, 1))
    this.keep(moment)
  }
}
