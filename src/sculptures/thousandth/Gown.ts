import type CarvedMesh from '../lib/CarvedMesh.ts'
import type {Section} from '../lib/sections.ts'
import type Crane from './Crane.ts'
import type {Side} from './Pose.ts'
import type Pose from './Pose.ts'
import type {Vector3} from 'three/webgpu'

import {clamp, lerp, smoothstep, wrap} from 'math'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, curve, samples} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import {bell} from './places.ts'
import {grown, sides} from './Pose.ts'

const {abs, atan2, ceil, cos, floor, hypot, max, min, PI, sin} = Math

/** What the cloth of the gown does on its way from the collar to the hem. */
export type Folds = {
  /** how deep it falls in folds toward the hem */
  deep: number
  /** how deep it is gathered at the yoke and how many gathers there are to a radian */
  gathers: readonly [depth: number, count: number]
  /** half as broad as the seam of the yoke is, as a share of the way down */
  seam: number
  /** how much each of the folds breaks into smaller ones */
  split: number
}

/** a limb under the cloth, thicker or thinner toward its other end */
type Limb = readonly [from: Vector3, to: Vector3, thick: number, thin: number]

/** A line from the middle of her body out to the cloth, by its angle from her back and by the share of the way from one side of the gown to the other, from -1 to 1. */
type Ray = {
  angle: number
  origin: Vector3
  share: number
  way: Vector3
}

/** where the collar and the hem of the gown are on the crane */
const collar = 0.474
const hem = (share: number) => 0.186 + 0.004 * sin(8 * share + 1)
/** the rows of the gown from its collar to its hem and the stations across it, in realtime */
const rows = 20
const stations = 30
/** Down a sleeve: half as thick as it is up to the ruffle behind the hand and back into it, with the most sections around the elbow. */
const girths = [[0, 0], [0.03, 0.026], [0.1, 0.043], [0.21, 0.0475], [0.33, 0.0505], [0.44, 0.049], [0.53, 0.05], [0.59, 0.0515], [0.64, 0.052], [0.69, 0.05], [0.75, 0.0465], [0.82, 0.043], [0.885, 0.0385], [0.935, 0.0265], [0.965, 0.0305], [0.99, 0.0305], [1, 0.0275], [0.985, 0.019], [0.95, 0]]
/** joins two distances into one, with a round transition as wide as `soft` */
const blend = (a: number, b: number, soft: number) => min(a, b) - max(0, soft - abs(a - b)) ** 2 / (4 * soft)
/** how far a place is out of a limb, negative within it */
const distanceTo = ({x, y, z}: Vector3, [from, to, thick, thin]: Limb) => {
  const [ux, uy, uz] = [to.x - from.x, to.y - from.y, to.z - from.z]
  const [px, py, pz] = [x - from.x, y - from.y, z - from.z]
  const t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz), 0, 1)
  return hypot(px - ux * t, py - uy * t, pz - uz * t) - lerp(thick, thin, t)
}
/** How far a cloth is from the middle if it is pulled taut over these places, each given by its angle and its distance. */
const tauten = (angles: ReadonlyArray<number>, reaches: ReadonlyArray<number>) => {
  const places = angles.map((angle, i) => [reaches[i] * sin(angle), reaches[i] * cos(angle)] as const)
  const kept: Array<number> = []
  for (const [i, [x, y]] of places.entries()) {
    while (kept.length > 1) {
      const [a, b] = [places[kept.at(-2)!], places[kept.at(-1)!]]
      if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) {
        break
      }
      kept.pop()
    }
    kept.push(i)
  }
  let next = 1
  return angles.map((angle, i) => {
    while (next < kept.length - 1 && kept[next] < i) {
      next++
    }
    const [a, b] = [places[kept[next - 1]], places[kept[next]]]
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    return max(reaches[i], (a[0] * dy - a[1] * dx) / (sin(angle) * dy - cos(angle) * dx))
  })
}
/** evens out a row of numbers over `reach` of them to either side */
const soften = (values: ReadonlyArray<number>, reach: number) => values.map((_, i) => {
  let sum = 0
  for (let k = -reach; k <= reach; k++) {
    sum += values[clamp(i + k, 0, values.length - 1)]
  }
  return sum / (2 * reach + 1)
})

/** The nightgown, one cloth over her back, her seat and her knees, and its sleeves. */
export default class Gown extends CarvedSegment<CarvedMesh & {
  readonly crane: Crane
  readonly pose: Pose
}> {
  override apply() {
    this.body()
    for (const side of sides) {
      this.sleeve(side)
    }
  }

  /** how far the cloth of the gown lies above what it covers, by the share of the way from the collar to the hem and by the angle around the back */
  protected drape(isSimple: boolean, t: number, angle: number) {
    const {deep, gathers: [depth, count], seam, split} = this.folds(isSimple)
    // From the seam of a yoke, the cloth is gathered. Toward the hem, the gathers run together into fewer, deeper folds.
    const yoke = 0.0055 * bell(t - 0.2, seam)
    const wave = angle * count + 0.9 * sin(3.2 * t + 1.9 * angle) + 0.6
    const gathers = depth * sin(2 * wave) * smoothstep(0.21, 0.32, t) * smoothstep(0.85, 0.42, t)
    // the blades of her shoulders and the hollow between them
    const bones = 0.019 * bell(abs(angle) - 0.62, 0.3) * bell(t - 0.27, 0.1) - 0.018 * bell(angle, 0.24) * bell(t - 0.36, 0.2)
    // They fan out from her seat. No two are as broad or as deep.
    const fan = 4.3 * angle + 0.8 * sin(2.1 * angle + 1) + 0.5 * sin(3 * t)
    const fall = deep * (0.72 + 0.28 * sin(2.7 * angle + 2)) * smoothstep(0.42, 0.95, t)
    const hanging = fall * (abs(sin(fan)) ** 0.85 - 0.5) + split * fall * (abs(sin(1.9 * fan + 0.7)) - 0.5)
    const roll = 0.006 * bell(t - 0.975, 0.02)
    return yoke + gathers + bones + hanging + roll
  }

  /** Fewer and deeper folds are all that a coarse mesh can show. */
  protected folds(_isSimple: boolean): Folds {
    return {
      deep: 0.035,
      gathers: [0.015, 2.7],
      seam: 0.03,
      split: 0,
    }
  }

  /** how a cuff is ruffled, by the angle around the hand, not at all in realtime */
  protected ruffle(_isSimple: boolean, _t: number, _angle: number) {
    return 0
  }

  /** what the seam of a sleeve and the gathers at its cuff add to it, nothing in realtime */
  protected stitches(_isSimple: boolean, _t: number, _angle: number) {
    return 0
  }

  /** The folds of a sleeve, by the way along the arm and by the angle around it, both from the crook of the elbow. They run along the arm and wind around it a little, round with sharp valleys between them. */
  protected wrinkles(_isSimple: boolean, along: number, around: number) {
    return 0.012 * (abs(sin(1.5 * around + 5 * along + 0.4)) ** 0.8 - 0.62)
  }

  private body() {
    const {carving, crane} = this.mesh
    const limbs = this.limbs()
    carving.loft(detail => {
      const count = rows * detail
      const scans = samples(count + 1, i => this.scan(i / count, stations * detail, limbs))
      // Past her knees, the cloth turns in so quickly that neighboring rays see other sides of it, so it is evened out along both ways.
      const level = scans.map(({reaches}) => soften(reaches, ceil(detail * 0.8)))
      const across = level[0].map((_, k) => soften(level.map(row => row[k]), floor(detail * 0.8)))
      const ring = (i: number, inset: number): Section => {
        const t = i / count
        const {rays} = scans[i]
        const reaches = across.map(column => column[i])
        // Where she straddles the crane, it is pulled taut. Smoothed, or it would jump wherever it comes to rest on another place.
        const sag = soften(tauten(rays.map(({angle}) => angle), reaches).map((reach, k) => reach - reaches[k]), 2 * detail)
        const tight = lerp(0.42, 0.85, smoothstep(0.75, 1, t)) * smoothstep(0.32, 0.6, t)
        const cloth = rays.map(({angle, origin, share, way}, k) => origin.clone().addScaledVector(way, reaches[k] + (tight * sag[k] + this.drape(detail === 1, t, angle)) * smoothstep(1, 0.72, abs(share)) - inset))
        return [...cloth, ...this.core(lerp(collar, hem(0), t), 4 * detail, inset)]
      }
      // Under the hem, the cloth goes back up around her legs.
      return [[crane.on(collar + 0.002, 0, 0.066)], ...samples(count + 1, i => ring(i, 0)), ring(count, 0.012), ring(count - detail, 0.034), [crane.frame(0.225).point]]
    }, [4, 8, 12, 16], false, 75)
  }

  /** the way back from one edge of the gown to the other, deep within the crane */
  private core(at: number, count: number, inset: number): Section {
    const {normal, point, side} = this.mesh.crane.frame(at)
    const reach = 0.3 * this.skinAround(at)(0) - inset
    return samples(count, k => {
      const angle = 1.9 * (1 - 2 * (k + 0.5) / count)
      return point.clone().addScaledVector(normal, reach * cos(angle)).addScaledVector(side, reach * sin(angle))
    })
  }

  /** what of her body the cloth lies on */
  private limbs(): Array<Limb> {
    const {crane, pose} = this.mesh
    const seat = crane.on(0.268, 0, 0.075)
    const blades = crane.on(0.437, 0, 0.056)
    const {side: left} = crane.frame(0.3)
    const limbs: Array<Limb> = [
      [seat, blades, 0.092, 0.084],
      // From her seat, the skirt runs out over the rump of the bird.
      [seat, crane.on(0.17, 0, 0.005), 0.088, 0.036],
      ...sides.flatMap((side): Array<Limb> => {
        const [hip, knee] = [seat.clone().addScaledVector(left, side * 0.062), pose.knee(side)]
        return [[hip, blades.clone().addScaledVector(left, side * 0.064), 0.082, 0.062], [hip, knee, 0.074, 0.067], [knee, knee.clone().lerp(pose.ankle(side), 0.6), 0.067, 0.086]]
      }),
      [pose.shoulder(-1), pose.shoulder(1), 0.047, 0.047],
      [blades, crane.on(0.5, 0, 0.066), 0.066, 0.044],
    ]
    return limbs.map(([from, to, thick, thin]) => [from, to, thick * grown, thin * grown])
  }

  /** Comes in along a ray until it meets the outermost shape, by how far a place on it is out of all of them. */
  private meet(distanceAt: (reach: number) => number) {
    let outside = 0.55
    let inside = outside
    while (inside > 0.02) {
      const distance = distanceAt(inside)
      if (distance < 0) {
        break
      }
      outside = inside
      inside -= max(0.002, distance * 0.85)
    }
    for (let step = 0; step < 10; step++) {
      const half = (inside + outside) / 2
      if (distanceAt(half) < 0) {
        inside = half
      } else {
        outside = half
      }
    }
    return inside
  }

  /** The rays from the middle of her body at a share of the way from the collar to the hem, and how far the cloth is on each of them. Seen from there, it is as far away as the shapes beneath it. */
  private scan(t: number, count: number, [torso, ...others]: ReadonlyArray<Limb>) {
    const spread = lerp(2.45, 2.05, smoothstep(0.35, 0.7, t))
    const skin = this.skinAround(lerp(collar, hem(0), t))
    const [height] = interpolate([[0, 0.066], [0.35, 0.06], [0.75, -0.03], [1, -0.05]], t)
    const from = skin(0) + height
    const lying = lerp(0.5, 1.15, smoothstep(0.42, 0.85, t))
    const rays = samples(count + 1, (k): Ray => {
      const share = 2 * k / count - 1
      const angle = share * spread
      const {normal, point, side} = this.mesh.crane.frame(lerp(collar, hem(share), t))
      return {
        angle,
        origin: point.addScaledVector(normal, from),
        share,
        way: normal.multiplyScalar(cos(angle)).addScaledVector(side, sin(angle)),
      }
    })
    const reaches = rays.map(({angle, origin, way}) => this.meet(reach => {
      const place = origin.clone().addScaledVector(way, reach)
      let distance = distanceTo(place, torso)
      for (const limb of others) {
        distance = blend(distance, distanceTo(place, limb), 0.08)
      }
      // Below her seat, the cloth lies on the bird. Beside her, it disappears in the down.
      const [aside, up] = [reach * sin(angle), from + reach * cos(angle)]
      const around = atan2(aside, up)
      const lies = smoothstep(0.42, 0.62, t) * smoothstep(lying + 0.15, lying - 0.1, abs(around))
      return blend(distance, hypot(aside, up) - skin(around) - lerp(-0.035, 0.013, lies), 0.05)
    }))
    return {
      rays,
      reaches,
    }
  }

  /** how far the down of the crane is from its spine in a direction around it */
  private skinAround(at: number) {
    const {crane} = this.mesh
    const {normal, point, side} = crane.frame(at)
    const table = samples(49, i => {
      const place = crane.on(at, (i - 24) / 24 * PI).sub(point)
      return [atan2(place.dot(side), place.dot(normal)), place.length()]
    })
    table[0][0] = -PI
    table[48][0] = PI
    return (angle: number) => {
      let high = 1
      while (high < 48 && table[high][0] < angle) {
        high++
      }
      const [[from, near], [to, far]] = [table[high - 1], table[high]]
      return lerp(near, far, clamp((angle - from) / (to - from), 0, 1))
    }
  }

  /** a sleeve with a gathered cuff, wide enough for her arm to disappear in */
  private sleeve(side: Side) {
    const {elbow, line: path} = this.mesh.pose.arm(side)
    const inward = path.at(elbow + 0.08).tangent.sub(path.at(elbow - 0.08).tangent)
    const crook = atan2(inward.dot(path.at(elbow).side), inward.dot(path.at(elbow).normal))
    this.mesh.carving.loft(detail => curve(girths, detail).map(([t, radius]) => {
      const {normal, point, side: across} = path.at(t)
      const near = 0.02
      const bend = path.at(t + near).tangent.sub(path.at(t - near).tangent).divideScalar(2 * near * path.length)
      const loose = radius > 0.03 ? smoothstep(0.14, 0.32, t) * smoothstep(0.92, 0.85, t) : 0
      return circle(radius ? 10 * detail : 1, angle => {
        const way = normal.clone().multiplyScalar(cos(angle)).addScaledVector(across, sin(angle))
        // It hangs from the arm instead of clinging to it.
        const sag = 0.02 * max(0, -way.y) ** 1.5
        const reach = grown * (radius * (1 + this.ruffle(detail === 1, t, angle)) + loose * (sag + this.wrinkles(detail === 1, (t - elbow) * path.length, wrap(angle - crook, -PI, PI))) + this.stitches(detail === 1, t, angle))
        // There is only so much room in the crook of the elbow.
        const room = 0.85 / max(1e-3, way.dot(bend))
        return point.clone().addScaledVector(way, min(reach, room))
      })
    }), [4, 7, 9, 12], false, 50, {sheared: true})
  }
}
