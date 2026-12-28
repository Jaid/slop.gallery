import type {Relief} from '../lib/Cage.ts'
import type CarvedMesh from '../lib/CarvedMesh.ts'
import type {Section} from '../lib/sections.ts'
import type {Joint} from './digits.ts'
import type {Side} from './Pose.ts'
import type Pose from './Pose.ts'
import type {Vector3} from 'three/webgpu'

import {degreesToRadians} from 'math'

import Cage from '../lib/Cage.ts'
import CarvedSegment from '../lib/CarvedSegment.ts'
import {around, slack} from './digits.ts'
import {grown, sides} from './Pose.ts'

const {cos, sin} = Math

/** A place of a leg in the measures of a child of six, seen from its side: from the ankle toward the toes and out of the back of the foot. */
type Spot = readonly [ahead: number, up: number]

/** From below the knee to the ankle: the share of the way, half the breadth and half the depth. */
const shin = [[0.4, 0.0345, 0.0385], [0.74, 0.0255, 0.027]] as const
/** From the ankle to where the toes part: the section of the foot between a place on its back and one on its heel or its sole, half the breadth, how much farther back its outer edge is and how high its inner edge is off the ground. */
const foot: ReadonlyArray<readonly [over: Spot, under: Spot, half: number, slant: number, arch: number]> = [
  [[-0.012, 0.038], [-0.042, 0.01], 0.0225, 0, 0],
  [[0.009, 0.0225], [-0.053, -0.012], 0.024, 0, 0],
  [[0.023, 0.018], [-0.048, -0.043], 0.0255, 0, 0],
  [[0.039, 0.013], [-0.02, -0.0605], 0.0265, 0, 0],
  [[0.06, -0.002], [0.02, -0.034], 0.0275, 0.002, 0.016],
  [[0.08, -0.023], [0.062, -0.064], 0.035, 0.009, 0.002],
  [[0.095, -0.033], [0.088, -0.05], 0.0355, 0.012, 0],
]
/** From the big toe to the little one: how long it is, half as thick as it is and how far it bends down at its joints, in degrees. */
const toes = [
  [0.034, 0.0112, [16, 24]],
  [0.031, 0.0077, [6, 46]],
  [0.028, 0.0073, [6, 48]],
  [0.025, 0.007, [8, 50]],
  [0.022, 0.0068, [10, 50]],
] as const
/** the corners of the cage across a foot, from its inner edge to its outer one, between which the toes come out */
const columns = [-1, -0.36, 0, 0.34, 0.67, 1] as const
/** What lies between two sections of a leg, from the knee on. It is parted wherever the foot is hollow. */
const zones = ['calf', 'calf', 'ankle', 'ankle', 'heel', 'heel', 'heel', 'ball', 'ball'] as const
/** how far a foot hangs down from its shin, in degrees */
const hanging = 38

/** Her legs, which hang down on both sides of the crane. Each is a single skin from the knee to the toes, with its calf, its heel and its sole facing away from it. */
export default class Legs extends CarvedSegment<CarvedMesh & {readonly pose: Pose}> {
  override apply() {
    for (const side of sides) {
      this.leg(side)
    }
  }

  /** the directions a leg and its foot run in */
  protected axes(side: Side) {
    const {pose} = this.mesh
    const down = pose.ankle(side).sub(pose.knee(side)).normalize()
    const front = pose.front(side).projectOnPlane(down).normalize()
    const bent = degreesToRadians(hanging)
    return {
      ahead: down.clone().multiplyScalar(cos(bent)).addScaledVector(front, sin(bent)),
      front,
      out: front.clone().cross(down).multiplyScalar(side),
      up: front.clone().multiplyScalar(cos(bent)).addScaledVector(down, -sin(bent)),
    }
  }

  /** what is cut into the skin, nothing in realtime */
  protected relief(_side: Side, _toes: ReadonlyArray<ReadonlyArray<Joint>>): Relief | undefined {
    return undefined
  }

  private leg(side: Side) {
    const {pose} = this.mesh
    const [knee, ankle] = [pose.knee(side), pose.ankle(side)]
    const {ahead, front, out, up} = this.axes(side)
    const cage = new Cage
    const sections = [
      this.section((x, y) => pose.thigh(side).addScaledVector(out, 0.03 * grown * x).addScaledVector(front, 0.03 * grown * y)),
      ...shin.map(([share, wide, deep]) => this.section((x, y) => knee.clone().lerp(ankle, share).addScaledVector(out, wide * grown * slack * x).addScaledVector(front, deep * grown * slack * y))),
      ...foot.map(([over, under, half, slant, arch]) => {
        const [center, reach] = [1, -1].map(sign => over.map((value, axis) => (value + sign * under[axis]) / 2))
        return this.section((x, y) => {
          const [a, b] = center.map((value, axis) => (value + reach[axis] * y * slack) * grown)
          const hollow = y < 0 && x < 0 ? arch * x * x * grown : 0
          return ankle.clone().addScaledVector(ahead, a - slant * x * grown).addScaledVector(up, b + hollow).addScaledVector(out, half * grown * slack * x)
        })
      }),
    ]
    const loops = sections.map(section => section.map(point => cage.vertex(point)))
    cage.face(loops[0].toReversed(), 'calf')
    for (let i = 1; i < loops.length; i++) {
      cage.join(loops[i - 1], loops[i], zones[i - 1])
    }
    const edge = loops.at(-1)!
    const digits = toes.map((_, i) => this.toe(side, i))
    for (const [i, digit] of digits.entries()) {
      cage.grow([edge[i], edge[i + 1], edge[10 - i], edge[11 - i]], digit.map(around), i ? 'toes' : 'big toe')
    }
    cage.carve(this.mesh.carving, {relief: this.relief(side, digits)})
  }

  /** a loop over the front of a leg and back behind it, each of its corners by how far it is to the outside and to the front, from -1 to 1 */
  private section(corner: (x: number, y: number) => Vector3): Section {
    const over = columns.map(x => [x, 1 - 0.5 * x * x] as const)
    return [...over.map(([x, y]) => corner(x, y)), ...over.toReversed().map(([x, y]) => corner(x, -y))]
  }

  private toe(side: Side, index: number): Array<Joint> {
    const {ahead, out, up} = this.axes(side)
    const [long, half, bent] = toes[index]
    const [over, under, wide, slant] = foot.at(-1)!
    const across = (columns[index] + columns[index + 1]) / 2
    const [start, high] = over.map((value, axis) => (value + under[axis]) / 2)
    const point = this.mesh.pose.ankle(side).addScaledVector(ahead, (start - slant * across) * grown).addScaledVector(up, high * grown).addScaledVector(out, across * wide * grown)
    return bent.map((degrees, i) => {
      const down = degreesToRadians(degrees)
      const along = ahead.clone().multiplyScalar(cos(down)).addScaledVector(up, -sin(down))
      point.addScaledVector(along, long * grown * (i ? 0.55 : 0.45))
      return {
        along,
        back: up.clone().multiplyScalar(cos(down)).addScaledVector(ahead, sin(down)),
        beside: out.clone(),
        half: half * grown * (i ? 1 : 0.9),
        point: point.clone(),
      }
    })
  }
}
