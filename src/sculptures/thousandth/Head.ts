import type CarvedMesh from '../lib/CarvedMesh.ts'
import type {Section} from '../lib/sections.ts'
import type Crane from './Crane.ts'
import type {Vector3} from 'three/webgpu'

import {clamp, lerp, smoothstep} from 'math'

import CarvedSegment from '../lib/CarvedSegment.ts'
import Path from '../lib/Path.ts'
import {between, circle, curve, samples, v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import {bell} from './places.ts'
import {grown} from './Pose.ts'

const {abs, cos, max, min, PI, sin} = Math
/** from her chin to her crown, in meters. All measures of the head are shares of it. */
const head = 0.245 * grown
/** By the height above the chin: half the breadth of the head, where its widest place is, and how far its face and its back reach from there. */
const outline = [[0, 0, 0.12, 0.12, 0.12], [0.02, 0.1, 0.12, 0.28, 0], [0.06, 0.18, 0.08, 0.345, -0.1], [0.12, 0.255, 0.04, 0.365, -0.18], [0.2, 0.325, 0.01, 0.375, -0.25], [0.3, 0.378, -0.02, 0.38, -0.32], [0.42, 0.4, -0.04, 0.375, -0.41], [0.54, 0.41, -0.05, 0.395, -0.46], [0.67, 0.402, -0.05, 0.405, -0.475], [0.79, 0.36, -0.05, 0.37, -0.44], [0.89, 0.275, -0.05, 0.285, -0.35], [0.96, 0.165, -0.05, 0.16, -0.22], [1, 0, -0.05, -0.05, -0.05]]
/** the heights at which the mesh runs across the face, closer at the lids, the nostrils and the lips */
const levels = [0, 0.025, 0.07, 0.115, 0.145, 0.165, 0.184, 0.2, 0.212, 0.226, 0.245, 0.275, 0.3, 0.325, 0.352, 0.38, 0.405, 0.418, 0.431, 0.452, 0.485, 0.53, 0.58, 0.66, 0.78, 0.9, 1]
/** the turns at which it runs down one half of the face, in radians from its middle */
const turns = [0, 0.055, 0.115, 0.18, 0.26, 0.35, 0.45, 0.56, 0.68, 0.82, 1.02, 1.3, 1.75, 2.35, PI]

/** Her head, asleep against the neck of the crane. */
export default class Head extends CarvedSegment<CarvedMesh & {readonly crane: Crane}> {
  /** how it lies there: where its middle is, and where its left, its crown and its face point */
  private pillow!: Record<'crown' | 'face' | 'left' | 'middle', Vector3>

  override apply() {
    const {crane} = this.mesh
    const at = 0.532
    // It has sunk against the side of the neck, so it is seen from the entrance as well.
    const middle = crane.on(at, 1.08, 0.36 * head)
    const {point, side, tangent} = crane.frame(at)
    const near = point.sub(middle).normalize()
    const crown = tangent.clone().addScaledVector(near, 0.34).normalize()
    const face = side.clone().addScaledVector(crane.off(at, 0), -0.72).addScaledVector(crown, -0.1)
    face.addScaledVector(crown, -face.dot(crown)).normalize()
    this.pillow = {
      crown,
      face,
      left: crown.clone().cross(face),
      middle,
    }
    this.neck()
    this.face()
    this.hair()
  }

  /** how deep the grooves between the locks of her hair are. A coarse mesh needs deeper ones to show them. */
  protected depth(_isSimple: boolean) {
    return 0.044
  }

  /** how broadly the line between her lids is cut, for the same reason */
  protected lashes(_isSimple: boolean) {
    return 1.5
  }

  /** how the hair is combed: how far it stands out in a lock, by the place across it from 0 to 1, not at all in realtime */
  protected strands(_isSimple: boolean, _place: number, _down: number) {
    return 0
  }

  /** Her face, carved from a single skin like the skull under it: a round brow, shut eyes, a small nose and closed lips. */
  private face() {
    this.mesh.carving.loft(detail => {
      const across = [...turns.slice(1).toReversed().map(turn => -turn), ...turns.slice(0, -1)]
      const loop = samples(across.length * detail, k => {
        const low = Math.floor(k / detail)
        const from = across[low]
        const to = across[low + 1] ?? PI
        return lerp(from, to, k / detail - low)
      })
      return samples((levels.length - 1) * detail + 1, i => {
        const y = between(levels, i / detail)
        const [wide, ear, front, back] = interpolate(outline, y)
        if (i === 0 || i === (levels.length - 1) * detail) {
          return [this.onHead(0, y, ear)]
        }
        return loop.map(turn => {
          const [s, c] = [sin(turn), cos(turn)]
          const x = wide * s
          if (c <= 0) {
            return this.onHead(x, y, ear + (ear - back) * c)
          }
          // A child’s face is broad and flat, then turns quickly into the temples.
          const flat = 1 + 0.16 * s * s
          const z = ear + (front - ear) * c * flat
          const [up, out] = this.features(detail === 1, x, y, c)
          return this.onHead(x, y + up, z + out)
        })
      })
    }, [8, 16], false, 85)
  }

  /** How far the features move a place of the face up and out. The rows of the mesh that lie on the line of the lashes and between the lips are bent along with them. */
  private features(isSimple: boolean, x: number, y: number, facing: number): [number, number] {
    const side = abs(x)
    // the bridge, the round tip and the wings of the nose, which turns in below
    const bridge = 0.024 * bell(x, 0.05) * smoothstep(0.52, 0.4, y) * smoothstep(0.27, 0.33, y)
    const tip = 0.066 * Math.exp(-((x / 0.05) ** 2) - ((y - 0.336) / (y > 0.336 ? 0.06 : 0.04)) ** 2)
    const wings = 0.02 * bell(side - 0.046, 0.024) * bell(y - 0.318, 0.028)
    const nostrils = -0.011 * bell(side - 0.026, 0.015) * bell(y - 0.293, 0.012)
    // the lids over the balls of the eyes and the line where they meet
    const u = (side - 0.168) / 0.086
    const lidded = max(0, 1 - (u / 1.12) ** 4)
    const socket = -0.026 * bell(side - 0.135, 0.1) * bell(y - 0.45, 0.075)
    const ball = 0.038 * max(0, 1 - (u / 1.15) ** 2) ** 0.75 * bell(y - 0.436, 0.05)
    const cut = this.lashes(isSimple)
    const lashes = lidded * (0.009 * bell(y - 0.4305, 0.009) - 0.019 * cut * bell(y - 0.4175, 0.0072 * cut))
    const brow = 0.007 * bell(side - 0.175, 0.12) * bell(y - 0.55, 0.04)
    const cheek = 0.04 * bell(side - 0.212, 0.12) * bell(y - 0.285, 0.1)
    // lips: a bow above, a fuller one below, and a shadow between and under them
    const r = side / 0.071
    const open = max(0, 1 - r * r) ** 0.62
    const lips = open * (0.026 * bell(y - 0.222, 0.019) * (1 - 0.2 * bell(x, 0.013)) + 0.033 * bell(y - 0.176, 0.021) - 0.017 * bell(y - 0.2, 0.0075))
    const mouth = 0.02 * bell(side, 0.13) * bell(y - 0.205, 0.07)
    const corner = -0.01 * bell(side - 0.076, 0.016) * bell(y - 0.202, 0.017)
    const philtrum = -0.006 * bell(x, 0.013) * bell(y - 0.255, 0.018)
    const chin = 0.032 * bell(x, 0.085) * bell(y - 0.085, 0.045) - 0.008 * bell(x, 0.07) * bell(y - 0.138, 0.018)
    const out = bridge + tip + wings + nostrils + socket + ball + lashes + brow + cheek + lips + mouth + corner + philtrum + chin
    const bow = 0.026 * min(1, u * u) * smoothstep(1.7, 1, abs(u)) - 0.004 * clamp(u, -1, 1)
    const up = bow * bell(y - 0.418, 0.05) + (0.007 * min(1, r * r) * smoothstep(2, 1, r) + 0.004 * bell(side - 0.02, 0.014)) * bell(y - 0.205, 0.028)
    return [up, out * smoothstep(0.1, 0.5, facing)]
  }

  /** a bob with a fringe, combed into locks from the crown */
  private hair() {
    const {carving} = this.mesh
    const locks = 13
    const perLock = 4
    const rows = [0.1, 0.24, 0.38, 0.52, 0.66, 0.79, 0.91, 1]
    carving.loft(detail => {
      const count = locks * perLock * detail
      const steps = (rows.length - 1) * detail
      const ring = (t: number, inset: number): Section => circle(count, (turn, k) => {
        const place = k / (perLock * detail)
        const lock = Math.floor(place)
        const u = place - lock
        // It is open over the face, where the fringe ends above the brows, and ends in points everywhere.
        const angle = turn > PI ? turn - 2 * PI : turn
        const side = smoothstep(0.72, 1.12, abs(angle))
        const point = lerp(0.055, 0.02, side) * (1 - 3.2 * side * (1 - side)) * (1 - (1 - abs(2 * u - 1) ** 1.6) * (1 + 0.35 * sin(5 * lock)))
        const end = lerp(0.61, lerp(0.27, 0.11, smoothstep(1, 1.65, abs(angle))), side) + point
        const y = lerp(1, end, 1 - cos(t * PI / 2) ** 1.15)
        const [wide, ear, front, back] = interpolate(outline, y)
        const below = smoothstep(0.42, 0.18, y)
        // thin where it frames the face, full behind the ears
        const full = smoothstep(0.9, 1.7, abs(angle))
        const volume = (0.026 + 0.05 * smoothstep(1, 0.6, y) * full + 0.014 * smoothstep(0.8, 0.95, y)) * (1 - inset) - 0.075 * inset
        const flute = (1 - abs(2 * u - 1) ** 2.2) ** 0.6 * (1 + 0.4 * sin(7 * lock))
        const combed = volume + (inset ? 0 : this.depth(detail === 1) * (flute - 0.6) * smoothstep(0.16, 0.5, t) + this.strands(detail === 1, place, t))
        // Where it frames the face, its ends come to lie on the skin.
        const lift = inset ? combed : lerp(combed * lerp(1, 0.45, smoothstep(0.86, 1, t)), 0.004, smoothstep(0.93, 1, t) * smoothstep(1.5, 1.05, abs(angle)) * smoothstep(0.22, 0.42, y))
        // Below the ears, it falls straight and turns in a little instead of following the jaw.
        const breadth = lerp(wide, max(wide, 0.375 - 0.05 * smoothstep(0.22, 0.08, y)), below)
        const depth = cos(angle) > 0 ? front - ear : lerp(ear - back, max(ear - back, 0.38), below)
        // On the crown, it is as thick upward as it is outward elsewhere.
        const upward = smoothstep(0.72, 1, y)
        const outward = Math.sqrt(1 - upward ** 2)
        return this.onHead((breadth + lift * outward) * sin(angle), y + lift * upward, ear + (depth + lift * outward) * cos(angle))
      })
      return [[this.onHead(0, 1.04, -0.05)], ...samples(steps + 1, i => ring(between(rows, i / detail), 0)), ring(1, 1), [this.onHead(0, 0.5, -0.1)]]
    }, [4], false, 62)
  }

  /** her neck, which rises from a rolled neckband */
  private neck() {
    const {crane} = this.mesh
    const [low, high] = [crane.on(0.44, 0.3, 0.056), this.onHead(0, 0.42, -0.02)]
    const path = new Path([low, low.clone().lerp(high, 0.45).addScaledVector(crane.off(0.48, 0), 0.012), high], [v(0, 0, 1), v(0, 0, 1), v(0, 0, 1)])
    const turn = (rows: ReadonlyArray<ReadonlyArray<number>>) => this.mesh.carving.loft(detail => curve(rows, detail).map(([t, radius]) => {
      const {normal, point, side} = path.at(t)
      return circle(radius ? 12 * detail : 1, angle => point.clone().addScaledVector(normal, grown * radius * cos(angle)).addScaledVector(side, grown * radius * sin(angle)))
    }))
    turn([[0, 0], [0.02, 0.066], [0.2, 0.06], [0.42, 0.055], [0.65, 0.056], [0.98, 0.064], [1, 0]])
    turn([[0.24, 0], [0.25, 0.066], [0.33, 0.069], [0.42, 0.066], [0.44, 0.06], [0.4, 0]])
  }

  /** a place of the head by its height above the chin, all in shares of her head */
  private onHead(x: number, y: number, z: number) {
    const {crown, face, left, middle} = this.pillow
    return middle.clone().addScaledVector(left, x * head).addScaledVector(crown, (y - 0.5) * head).addScaledVector(face, z * head)
  }
}
