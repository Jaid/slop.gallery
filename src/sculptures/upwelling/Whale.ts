import type CarvedMesh from '../lib/CarvedMesh.ts'
import type {Frame} from '../lib/Path.ts'
import type {Section} from '../lib/sections.ts'
import type {Vector3} from 'three/webgpu'

import {smoothstep, wrap} from 'math'

import CarvedSegment from '../lib/CarvedSegment.ts'
import Path from '../lib/Path.ts'
import {between, circle, samples, v} from '../lib/sections.ts'
import {interpolate, track} from '../lib/track.ts'

const {abs, cos, exp, max, min, PI, sign, sin} = Math

export type Point = readonly [x: number, y: number, z: number]

/** The left or the right of a whale. */
export type Flank = -1 | 1

export type Pose = {
  /** where its back faces, one direction to each point of the spine */
  back: ReadonlyArray<Point>
  /** from the tip of the snout to the notch of the flukes */
  spine: ReadonlyArray<Point>
}

/** how finely a whale is carved, in the steps of realtime */
export type Finish = {
  /** from the mouth to the first pleat, as shares of the way */
  lip: ReadonlyArray<number>
  pleats: number
  /** stations to a pleat, the first of them in its groove */
  pleatSteps: number
  /** the shares of the length to put a section at, behind the navel with only every other station */
  rows: ReadonlyArray<number>
  /** from the midline of the back to the mouth, as shares of the way */
  upper: ReadonlyArray<number>
}

export type FlipperPose = {
  /** scales its breadth */
  breadth?: number
  /** from the shoulder to the tip, without the shoulder itself */
  course: ReadonlyArray<Point>
  flank: Flank
  /** where its leading edge points, one direction to each point of the course including its root */
  leading: ReadonlyArray<Point>
  /** the angle at which it grows out of the flank, smaller where something presses against the belly */
  shoulder?: number
}

/** the share of the body where the grooves of the throat have ended */
const navel = 0.61
const bump = (x: number, width: number) => exp(-((x / width) ** 2))
const vector = ([x, y, z]: Point) => v(x, y, z)
// Along the body, all lengths as shares of its own, all angles in degrees from the midline of the back. Stations after L. Harrison Matthews’ measurements from 1937.
/** half the width, height above the spine and depth below it */
const girths = [
  [0, 0, 0, 0],
  [0.001, 0.0108, 0.0042, 0.0078],
  [0.004, 0.021, 0.008, 0.015],
  [0.012, 0.035, 0.014, 0.028],
  [0.025, 0.047, 0.019, 0.042],
  [0.05, 0.061, 0.026, 0.06],
  [0.1, 0.078, 0.037, 0.083],
  [0.15, 0.09, 0.049, 0.099],
  [0.2, 0.099, 0.063, 0.109],
  [0.26, 0.106, 0.077, 0.115],
  [0.33, 0.111, 0.088, 0.117],
  [0.4, 0.111, 0.094, 0.116],
  [0.5, 0.101, 0.092, 0.105],
  [0.6, 0.08, 0.082, 0.083],
  [0.7, 0.053, 0.067, 0.061],
  [0.8, 0.032, 0.051, 0.046],
  [0.86, 0.0235, 0.038, 0.035],
  [0.9, 0.021, 0.029, 0.027],
  [0.935, 0.0225, 0.0195, 0.0185],
  [0.965, 0.022, 0.012, 0.012],
  [0.988, 0.012, 0.0085, 0.0085],
  [1, 0, 0, 0],
]
/** the angle of the mouth and how deep it is cut, the angle of the uppermost pleat */
const faces = [
  [0, 92, 1, 128],
  [0.03, 86, 1, 122],
  [0.09, 79, 1, 116],
  [0.15, 83, 1, 115],
  [0.19, 91, 1, 118],
  [0.222, 102, 0.9, 123],
  [0.243, 110, 0.5, 126],
  [0.262, 112, 0, 125],
  [0.31, 92, 0, 121],
  [0.38, 78, 0, 120],
  [0.46, 78, 0, 124],
  [0.61, 86, 0, 138],
]
const girth = (at: number) => interpolate(girths, at)
const face = (at: number) => interpolate(faces, at)
const eye = {
  angle: 91,
  at: 0.254,
}

export default abstract class Whale extends CarvedSegment {
  /** the knob spots along the jaws of both whales */
  static jaws(perJaw: number, size: number) {
    const spots: Array<readonly [number, number, number]> = []
    for (let i = 0; i < perJaw; i++) {
      const t = (i + 0.4) / perJaw
      const at = 0.018 + 0.165 * t
      const [mouth] = face(at)
      // Toward the tip, the same distance from the lips is a wider angle.
      const clear = 16 * bump(t, 0.16)
      spots.push([at, mouth - 17 - clear - 5 * (i % 2), size * (1 - 0.25 * t) * (i % 3 === 1 ? 0.75 : 1)])
      spots.push([at + 0.006, mouth + 15 + clear + 8 * (i % 2), size * (0.95 - 0.2 * t) * (i % 3 === 2 ? 0.7 : 1)])
    }
    return spots
  }
  readonly length: number
  readonly path: Path
  private cached?: {
    at: number
    face: Array<number>
    frame: Frame
    girth: Array<number>
  }

  private readonly eyeSize: number
  private readonly spans = new Map<string, readonly [number, number]>

  /** `knuckles` tells how much her backbone shows along the tail stock, which age brings about. */
  constructor(mesh: CarvedMesh, {back, spine}: Pose, private readonly finish: Finish, private readonly knuckles = 0) {
    super(mesh)
    this.path = new Path(spine.map(vector), back.map(vector))
    this.length = this.path.length
    this.eyeSize = 0.0125 * this.length
  }

  /** Barnacles: little ribbed volcanoes around an open mouth. */
  barnacles(spots: ReadonlyArray<readonly [at: number, around: number, size: number]>, stations = 14) {
    for (const [at, around, size] of spots) {
      this.inlay(at, abs(around), around < 0 ? -1 : 1, stations, [[1.12, -0.3], [1, 0.08], [0.76, 0.5], [0.52, 0.78], [0.42, 0.74], [0.33, 0.2], [0, 0.12]], ([radius, height], turn) => {
        const plate = 1 + 0.045 * cos(turn * 7) * smoothstep(0.4, 0.6, radius) + 0.07 * cos(turn + size * 900)
        return [radius * plate * size * cos(turn), radius * plate * size * sin(turn), height * size]
      })
    }
  }

  /** The splash guard and the two nostrils behind it. */
  blowhole(stations: number) {
    for (const flank of [-1, 1] as const) {
      this.inlay(0.206, 3.4, flank, stations, [[1, -0.4], [0.86, 0.6], [0.66, 1], [0.44, 0.75], [0.3, -0.35], [0, -0.6]], ([radius, height], turn) => {
        const aft = radius * cos(turn)
        const splay = 0.0055 * (aft + 1)
        return [aft * 0.021, radius * sin(turn) * 0.0062 * (1 + 0.3 * aft) - splay * 0.5, height * 0.0052]
      })
    }
  }

  body() {
    const {lip, pleatSteps, pleats, rows, upper} = this.finish
    const steps = [...upper.slice(1), ...lip.slice(1), ...samples(pleats * pleatSteps, i => i)]
    const angleOf = (i: number, [mouth, , throat]: Array<number>) => {
      if (i <= upper.length - 1) {
        return mouth * between(upper, i)
      }
      const past = i - upper.length + 1
      if (past <= lip.length - 1) {
        return mouth + (throat - mouth) * between(lip, past)
      }
      return throat + (180 - throat) * (past - lip.length + 1) / (pleats * pleatSteps)
    }
    const loop = (at: number, count: number, angle: (i: number) => number): Section => {
      return samples(count * 2, i => (i <= count ? this.skin(at, angle(i), 1) : this.skin(at, angle(2 * count - i), -1)))
    }
    const lastPleated = rows.findIndex(at => at >= navel)
    this.mesh.carving.loft(detail => samples((rows.length - 1) * detail + 1, i => {
      const at = between(rows, i / detail)
      if (at === 0 || at === 1) {
        return [this.path.at(at).point]
      }
      const angles = face(at)
      if (i / detail < lastPleated) {
        return loop(at, steps.length * detail, k => angleOf(k / detail, angles))
      }
      const even = smoothstep(navel, 0.8, at)
      const count = steps.length / 2 * detail
      return loop(at, count, k => {
        const angle = angleOf(k / detail * 2, angles)
        return angle + (180 * k / count - angle) * even
      })
    }), samples(9, i => Math.round((i + 1) * (rows.length - 1) / 10)))
  }

  /** A small hooked fin on its hump. */
  dorsal(stations: number) {
    const {length: size} = this
    // height, how far its middle lies behind the root’s, half its chord and thickness
    const rise = track([[0, -0.012, -0.004, 0.056, 0.014], [0.16, 0.002, 0.001, 0.043, 0.0095], [0.36, 0.0085, 0.008, 0.031, 0.0068], [0.6, 0.0165, 0.0165, 0.02, 0.005], [0.82, 0.0232, 0.0245, 0.0112, 0.0034], [0.95, 0.0262, 0.0295, 0.0052, 0.0018], [1, 0.0268, 0.0315, 0, 0]])
    const {normal, point, side, tangent} = this.path.at(0.628)
    const hump = this.skin(0.628, 0, 1, false).sub(point).dot(normal)
    this.mesh.carving.loft(detail => samples(7 * detail + 2, i => {
      const t = max(0, i - 1) / (7 * detail)
      const [height, aft, chord, thickness] = rise(t)
      return circle(i === 0 || t === 1 ? 1 : stations * detail, turn => {
        if (i === 0) {
          return point.clone().addScaledVector(normal, hump + height * size)
        }
        const along = aft - chord * cos(turn)
        const across = thickness * sin(turn) * (1 + 0.4 * cos(turn))
        return point.clone().addScaledVector(normal, hump + height * size).addScaledVector(tangent, along * size).addScaledVector(side, across * size)
      })
    }))
  }

  /** A flipper that grows out of the shoulder without a seam. Its leading edge is knobbed over the joints of the hand within. */
  flipper({breadth = 1, course, flank, leading, shoulder: angle = 112}: FlipperPose, stations: number, cuts = 4) {
    const {length: size, mesh: {carving}} = this
    const root = {
      angle,
      at: 0.342,
    }
    const shoulder = this.skin(root.at, root.angle, flank, false)
    const line = new Path([shoulder, ...course.map(vector)], leading.map(vector))
    const outline = track([
      // half its chord and half its thickness, as shares of the flipper’s length
      [0, 0.1, 0.046],
      [0.12, 0.094, 0.036],
      [0.25, 0.103, 0.028],
      [0.36, 0.106, 0.025],
      [0.5, 0.098, 0.022],
      [0.65, 0.083, 0.018],
      [0.8, 0.064, 0.0145],
      [0.91, 0.043, 0.011],
      [0.97, 0.024, 0.0075],
      [1, 0, 0],
    ])
    const joints = [[0.26, 1], [0.36, 0.62], [0.455, 0.72], [0.545, 1], [0.63, 0.66], [0.71, 0.72], [0.785, 0.6], [0.85, 0.52], [0.91, 0.44], [0.96, 0.32]]
    // Its upper side is the one that faces the whale’s back.
    const upside = sign(line.at(0).side.dot(this.path.at(root.at).normal)) || 1
    const ring = (t: number, count: number): Section => {
      const {normal, point, side} = line.at(t)
      const [chord, thickness] = outline(t)
      let knob = 0
      for (const [joint, strength] of joints) {
        knob += strength * bump(t - joint, 0.021)
      }
      const scallop = 0.0042 * cos(t * 2 * PI * 9.5) * smoothstep(0.2, 0.35, t) * (1 - smoothstep(0.9, 1, t))
      return circle(t === 1 ? 1 : count, turn => {
        const along = cos(turn)
        const across = sin(turn)
        const front = max(0, along) ** 2.5
        const rear = max(0, -along) ** 3
        const x = chord * breadth * along + knob * 0.021 * front + scallop * rear
        // A thick rounded front that thins toward the trailing edge, with shallow hollows between the bones.
        const bones = 1 - 0.13 * cos(turn * 6) * smoothstep(0.1, 0.3, t) * (1 - smoothstep(0.7, 0.95, t))
        const y = (thickness * (1 + 0.46 * along) * bones + knob * 0.0125 * front) * across
        return point.clone().addScaledVector(normal, x * line.length).addScaledVector(side, y * upside * line.length)
      })
    }
    // Up to here it changes over from the outline of the shoulder to its own.
    const graft = 0.17
    /** the outline of the shoulder on the skin */
    const base = (count: number, scale: number, height: number): Section => circle(count, turn => {
      return this.near(root.at, root.angle, flank, -cos(turn) * 0.14 * line.length * breadth * scale, sin(turn) * 0.093 * line.length * scale, height * size)
    })
    const inner = [0, 0.14, 0.32, 0.54, 0.77]
    const outer = [graft, 0.215, ...joints.flatMap(([joint], i) => {
      const next = joints[i + 1]?.[0]
      return next ? [joint, joint + (next - joint) * 0.3, joint + (next - joint) * 0.7] : joint
    }), 0.986, 1]
    const total = inner.length + outer.length
    carving.loft(detail => {
      const count = stations * detail
      const skin = base(count, 1, -0.017)
      const muscle = base(count, 0.84, 0.003)
      const end = ring(graft, count)
      const beyond = ring(graft + 0.01, count)
      // They arrive in the direction the flipper goes on in.
      const outward = end.map((to, k) => to.clone().lerp(beyond[k], -8.4))
      return [[this.near(root.at, root.angle, flank, 0, 0, -0.03 * size)], ...samples((total - 1) * detail + 1, i => {
        const step = i / detail
        if (step < inner.length) {
          const t = between([...inner, 1], step)
          const u = 1 - t
          return skin.map((from, k) => {
            return from.clone().multiplyScalar(u ** 3).addScaledVector(muscle[k], 3 * u * u * t).addScaledVector(outward[k], 3 * u * t * t).addScaledVector(end[k], t ** 3)
          })
        }
        return ring(between(outer, step - inner.length), count)
      })]
    }, samples(cuts, i => Math.round((i + 1) * total / (cuts + 1)) + 1))
  }

  /** Both flukes in one sheet from tip to tip, cut in by the notch between them. `curl` bends their tips toward the back. */
  flukes({curl = [0.02, 0.02], span = 0.17, tear = 1}: {
    curl?: readonly [number, number]
    span?: number
    tear?: number
  }, steps: number, stations: number) {
    const {length: size} = this
    const {normal, point, side, tangent} = this.path.at(0.998)
    const half = track([
      // leading edge and trailing edge behind the notch, half the thickness
      [0, -0.094, -0.004, 0.0098],
      [0.05, -0.085, 0.009, 0.0092],
      [0.14, -0.072, 0.0225, 0.0078],
      [0.3, -0.056, 0.0285, 0.0062],
      [0.5, -0.033, 0.0265, 0.005],
      [0.7, -0.004, 0.0285, 0.0038],
      [0.86, 0.0225, 0.0385, 0.0026],
      [0.96, 0.0435, 0.05, 0.0014],
      [1, 0.0555, 0.0555, 0],
    ])
    this.mesh.carving.loft(detail => samples(2 * steps * detail + 1, i => {
      const raw = i / (steps * detail) - 1
      const u = abs(raw) ** 1.08 * sign(raw)
      const out = abs(u)
      const [front, rear, thickness] = half(out)
      const middle = (front + rear) / 2
      const chord = (rear - front) / 2
      // The trailing edge of every whale is torn in a way of its own.
      const torn = 0.0032 * tear * (sin(out * 29 + u * 3) + 0.7 * sin(out * 46 + sign(u) * 1.3)) * smoothstep(0.12, 0.3, out) * (1 - smoothstep(0.86, 0.98, out))
      return circle(out === 1 ? 1 : stations * detail, turn => {
        const along = -cos(turn)
        const y = middle + chord * along + torn * max(0, along) ** 4
        const ribs = 1 + 0.14 * cos(out * 34 + along * 2) * (1 - out)
        const z = thickness * sin(turn) * (1 - 0.42 * along) * ribs
        const bend = curl[u < 0 ? 0 : 1] * (out ** 2 * 1.5 - 0.2 * sin(out * PI))
        // Their rear halves dish away from the pull of the water.
        const dish = 0.13 * smoothstep(0, 0.35, out) * max(0, along) ** 2 * chord
        const x = u * (span - 0.35 * max(0, abs(curl[u < 0 ? 0 : 1])) * out)
        return point.clone().addScaledVector(side, x * size).addScaledVector(tangent, y * size).addScaledVector(normal, (z + bend + dish) * size)
      })
    }), samples(5, i => Math.round((i + 1) * 2 * steps / 6)))
  }

  /** Rings around a spot on the skin, which sink into it at the edge. Their shape is in shares of the length. */
  inlay(at: number, angle: number, flank: Flank, stations: number, rings: ReadonlyArray<ReadonlyArray<number>>, shape: (ring: ReadonlyArray<number>, turn: number) => Point, crease = 67) {
    const height = track(rings.map((ring, i) => [i, ...ring]))
    const {detail} = this.mesh.carving
    const count = (rings.length - 1) * detail
    const rows = samples(count + 1, i => {
      const ring = height(i / detail)
      return circle(i === count ? 1 : stations * detail, turn => {
        const [aft, up, raised] = shape(ring, turn)
        return this.near(at, angle, flank, aft * this.length, up * this.length, raised * this.length)
      })
    })
    this.mesh.carving.weave(rows, {
      crease,
      lid: true,
    })
  }

  /** The knobs on its head, from each of which a single hair grows in life. */
  knobs(spots: ReadonlyArray<readonly [at: number, angle: number, size: number]>, stations: number, flanks: ReadonlyArray<Flank> = [-1, 1]) {
    for (const [at, angle, size] of spots) {
      for (const flank of angle === 0 ? [1 as const] : flanks) {
        this.inlay(at, angle, flank, stations, [[1.12, -0.35], [0.86, 0.4], [0.5, 0.82], [0, 0.98]], ([radius, height], turn) => [radius * size * cos(turn), radius * size * sin(turn), height * size * 0.82])
      }
    }
  }

  /** An eye that looks down from between heavy lids. The iris is cut in, and the drilled pupil has the shape of a whale’s: a lobe hangs into it from above, which also catches the light. */
  openEye(flank: Flank, stations: number) {
    const axis = v(0.16, -0.12, 1).normalize()
    const right = v(1, 0, -axis.x / axis.z).normalize()
    const up = axis.clone().cross(right)
    const radius = 1.5
    const rings = track([[0, 80, 1], [1, 45, 1], [2, 31, 1], [3, 29, 0.965], [4, 26.5, 0.992], [5, 13.5, 0.985], [6, 11.5, 0.8], [7, 0, 0.74]])
    const {detail} = this.mesh.carving
    this.mesh.carving.weave(samples(7 * detail + 1, i => {
      const [polar, scale] = rings(i / detail)
      return circle(i === 7 * detail ? 1 : stations * detail, turn => {
        const pupil = polar < 15 ? 1 : 0
        const lobe = 1 - 0.42 * pupil * exp(-(((turn - PI / 2) / 0.5) ** 2))
        const angle = polar * lobe * (1 + 0.3 * pupil * cos(turn) ** 2) * PI / 180
        const {x, y, z} = axis.clone().multiplyScalar(cos(angle)).addScaledVector(right, sin(angle) * cos(turn)).addScaledVector(up, sin(angle) * sin(turn)).multiplyScalar(radius * scale)
        // drawn out toward the corners, which it has to fill
        const wide = 1 + 0.42 * smoothstep(31, 62, polar)
        return this.near(eye.at, eye.angle, flank, x * wide * this.eyeSize, y * this.eyeSize, (z - 0.96) * this.eyeSize)
      })
    }), {
      crease: 40,
      lid: true,
    })
    this.lids(flank, stations, {
      above: 0.47,
      below: -0.5,
      bulge: 0.6,
      creased: 1,
    })
  }

  /** the direction out of the unfolded skin */
  outward(at: number, angle: number, flank: Flank) {
    const along = this.skin(at + 0.004, angle, flank, false).sub(this.skin(at - 0.004, angle, flank, false))
    const around = this.skin(at, angle + 1, flank, false).sub(this.skin(at, angle - 1, flank, false))
    return along.cross(around).normalize().multiplyScalar(flank)
  }

  /** Healed welts side by side, as the teeth of an orca leave them. */
  rake(at: number, around: number, {count, length, turn}: {
    count: number
    length: number
    turn: number
  }, steps = 8) {
    const flank = around < 0 ? -1 : 1
    const {detail} = this.mesh.carving
    for (let i = 0; i < count; i++) {
      const place = i - (count - 1) / 2
      const reach = length * (1 - 0.13 * abs(place) - 0.08 * (i % 2))
      const pitch = 0.05
      const line = (t: number) => {
        const forth = (t - 0.5 + 0.04 * place) * reach
        const aside = place * pitch * (1 + 0.25 * t) + 0.12 * reach * (t - 0.5) ** 2 * 4
        return [forth * cos(turn) - aside * sin(turn), forth * sin(turn) + aside * cos(turn)] as const
      }
      this.mesh.carving.weave(samples(steps * detail + 1, k => {
        const t = k / (steps * detail)
        const [aft, up] = line(t)
        const full = sin(t * PI) ** 0.7 * (1 + 0.18 * sin(t * 17 + i * 2))
        return circle(k === 0 || k === steps * detail ? 1 : 6 * detail, round => {
          const across = 0.0155 * full * cos(round)
          return this.near(at, abs(around), flank, aft - across * sin(turn), up + across * cos(turn), 0.0085 * full * sin(round) - 0.0015)
        })
      }))
    }
  }

  /** An eye shut in sleep, its lids meeting in a line that is bent like a smile. */
  shutEye(flank: Flank, stations: number) {
    this.lids(flank, stations, {
      above: -0.72,
      below: -0.79,
      bulge: 0.92,
      creased: 0.4,
    })
  }

  /** The skin at a share of the length and at an angle from the midline of the back, with its folds or without. */
  skin(at: number, angle: number, flank: Flank, folded = true): Vector3 {
    if (this.cached?.at !== at) {
      this.cached = {
        at,
        face: face(at),
        frame: this.path.at(at),
        girth: girth(at),
      }
    }
    const {face: [mouth, open, throat], frame: {normal, point, side, tangent}, girth: [width, above, below]} = this.cached
    const turn = angle * PI / 180
    const across = sin(turn)
    const upward = cos(turn)
    const height = upward > 0 ? above : below
    const fromMouth = angle - mouth
    // The rostrum is a flat lid that sits within the broad bowl of the lower jaw.
    const flat = 1 - 0.16 * open * smoothstep(0.02, 0.1, at)
    let lift = -open * 0.007 * smoothstep(-34, -2, fromMouth) * (fromMouth < 0 ? 1 : bump(fromMouth, 4))
    lift += open * 0.007 * bump(fromMouth - 11, 9)
    lift += 0.0035 * bump(angle, 9) * smoothstep(0.01, 0.04, at) * (1 - smoothstep(0.15, 0.18, at))
    lift += 0.01 * bump(at - 0.203, 0.024) * bump(angle, 17)
    lift += 0.006 * bump(at - eye.at, 0.022) * bump(angle - eye.angle, 12)
    lift += 0.011 * bump(at - 0.605, 0.045) * bump(angle, 20)
    // The keel of the tail stock with its row of knuckles. Each spans two sections of the mother in realtime, so they show there as well.
    lift += 0.004 * bump(angle, 15) * smoothstep(0.64, 0.7, at) * (1 - smoothstep(0.93, 0.98, at)) * (1 + this.knuckles * cos(at * 2 * PI / 0.056))
    lift += 0.003 * bump(180 - angle, 15) * smoothstep(0.72, 0.8, at) * (1 - smoothstep(0.93, 0.98, at))
    if (folded) {
      lift -= open * 0.0105 * bump(fromMouth, 2.4)
      lift -= this.pleat(at, angle, throat, below)
    }
    const size = this.length
    const slopeX = across / max(width, 1e-6)
    const slopeY = upward / max(height, 1e-6)
    const slope = lift / max(Math.hypot(slopeX, slopeY), 1e-6)
    const lipped = 1 + 0.03 * open * bump(fromMouth - 14, 16)
    const x = width * across * lipped + slopeX * slope
    const y = height * sign(upward) * abs(upward) ** flat + slopeY * slope
    // The chin juts out below the snout.
    const jut = 0.014 * (1 - upward) / 2 * (1 - smoothstep(0.02, 0.16, at)) * smoothstep(0, 0.012, at)
    return point.clone().addScaledVector(side, flank * x * size).addScaledVector(normal, y * size).addScaledVector(tangent, -jut * size)
  }

  /** A spot above the skin. Here the angle runs on across the midlines, negative on the other flank, and around as often as it likes. */
  spot(at: number, around: number, height = 0) {
    const angle = wrap(around, -180, 180)
    const flank = angle < 0 ? -1 : 1
    return this.skin(at, abs(angle), flank, false).addScaledVector(this.outward(at, abs(angle), flank), height)
  }

  /**
   * The lids and the wrinkled skin around them in a single relief, which runs out into the head at its rim and dives below the eyeball at its opening.
   *
   * `above` and `below` tell how far the middles of the two lids’ edges are from the middle of the eye and `bulge` how far the ball presses them out, in radii like all lengths here. `creased` scales the folds.
   */
  private lids(flank: Flank, stations: number, {above, below, bulge, creased}: {
    above: number
    below: number
    bulge: number
    creased: number
  }) {
    // share of the way from the lids’ edges to the rim, height of the folds there
    const folds = [[1, -0.1], [0.9, -0.012], [0.74, 0.05], [0.62, -0.04], [0.52, 0.09], [0.42, 0.06], [0.34, -0.09], [0.26, 0.03], [0.13, 0.07], [0.03, 0.06], [0, 0.01], [0, -0.35], [0, -0.45]]
    const relief = track(folds.map((fold, i) => [i, ...fold]))
    const last = folds.length - 1
    const {detail} = this.mesh.carving
    this.mesh.carving.weave(samples(last * detail + 1, i => {
      const [share, fold] = relief(i / detail)
      const inside = max(0, i / detail - last + 2) / 2
      return circle(i === last * detail ? 1 : stations * detail, turn => {
        const along = cos(turn)
        const across = sin(turn)
        // The corners are drawn out, the front one lower than the rear one.
        const edgeAft = 1.32 * along
        const edgeUp = (across > 0 ? above : below) * abs(across) ** 1.25 + 0.09 * along
        const aft = (edgeAft + (2.45 * along - edgeAft) * share) * (1 - 0.3 * inside)
        const up = (edgeUp + (1.7 * across + 0.1 - edgeUp) * share) * (1 - 0.3 * inside)
        const dome = bulge * exp(-((aft / 1.55) ** 2) - (up / 1.35) ** 2) * (1 - smoothstep(0.6, 1, share))
        // The upper lid is the heavier one.
        const heavy = creased * (across > 0 ? 1.25 : 0.75 - 0.5 * smoothstep(0.35, 0.5, share))
        // Its folds run out toward the corners instead of circling the eye.
        const full = 1 - smoothstep(0.12, 0.36, share) * (1 - abs(across) ** 0.9)
        return this.near(eye.at, eye.angle, flank, aft * this.eyeSize, up * this.eyeSize, (dome + fold * (fold > -0.2 ? heavy * full : 1)) * this.eyeSize)
      })
    }), {
      crease: 80,
      lid: true,
    })
  }

  /** a spot by its distance in meters toward the tail and toward the back from another one, raised by a height */
  private near(at: number, angle: number, flank: Flank, aft: number, up: number, height: number) {
    const key = `${at}:${angle}`
    // how many meters a share of the length and a degree span there
    const [along, around] = this.spans.getOrInsertComputed(key, () => [
      this.spot(at + 0.01, angle).distanceTo(this.spot(at - 0.01, angle)) / 0.02,
      this.spot(at, angle + 4).distanceTo(this.spot(at, angle - 4)) / 8,
    ])
    return this.spot(at + aft / along, flank * (angle - up / around), height)
  }

  /** how deep the grooves of the throat are at a spot, each starting and ending on its own */
  private pleat(at: number, angle: number, throat: number, below: number) {
    const {pleats} = this.finish
    const across = (angle - throat) / (180 - throat) * pleats
    if (across < -1e-6 || at > navel) {
      return 0
    }
    const line = min(pleats, Math.round(across))
    const pitch = (180 - throat) / pleats * PI / 180 * below
    const distance = min(1, abs(across - line) * 2)
    const end = 0.47 + 0.13 * (line / pleats) ** 0.7 - 0.022 * (line % 2) - 0.014 * (line % 3)
    const fade = smoothstep(0.006, 0.05, at) * (1 - smoothstep(end - 0.07, end, at))
    // Broad straps with narrow cuts between them.
    return 0.44 * pitch * fade * (1 - distance) ** 1.9
  }
}
