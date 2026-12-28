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

/** A place of a hand in the measures of a child of six: from its knuckles toward the fingertips, from its middle toward the thumb and out of the down that it lies on. */
type Place = readonly [along: number, across: number, lift: number]

/** how far a joint points down into the down, how far it is turned toward the thumb and how far its nail faces there, in degrees */
type Turn = readonly [bent: number, spread: number, rolled: number]

/** From the wrist to where the fingers part: how far along, half the breadth, half the thickness and how high its middle is. */
const palm = [
  [-0.085, 0.0215, 0.0165, 0.0165],
  [-0.064, 0.026, 0.0165, 0.0165],
  [-0.04, 0.031, 0.0155, 0.0155],
  [-0.019, 0.0325, 0.014, 0.0145],
  [-0.002, 0.0325, 0.0098, 0.013],
] as const
/** From the little finger to the first: how long it is from where it parts from the next one, half as thick as it is there and how far back that is. */
const fingers = [
  [0.045, 0.0072, 0.008],
  [0.058, 0.0079, 0.002],
  [0.062, 0.0083, 0],
  [0.056, 0.0081, 0.003],
] as const
/** where the joints of a finger are, by the share of its length, and how much thinner it is there */
const joints = [[0.14, 0.98], [0.46, 1], [0.76, 0.95], [1, 0.82]] as const
type Gesture = {
  /** how far a finger bends at its joints, in degrees */
  bent: ReadonlyArray<number>
  /** how much of that each finger does */
  curl: ReadonlyArray<number>
  /** how far each finger is spread toward the thumb, in degrees */
  spread: ReadonlyArray<number>
  /** the joints of the thumb by their places, half as thick as it is there */
  thumb: ReadonlyArray<readonly [Place, half: number, Turn]>
}
/** The left hand lies flat on the down. In the right one, which hangs, no muscle holds the fingers straight anymore, the little one least of all. */
const gestures: Record<Side, Gesture> = {
  [-1]: {
    bent: [12, 26, 50, 64],
    curl: [1.2, 1.12, 1, 0.78],
    spread: [-3, -1, 1, 3],
    thumb: [
      [[-0.036, 0.035, 0.0105], 0.0103, [16, 40, 42]],
      [[-0.017, 0.0415, 0.004], 0.0094, [22, 12, 54]],
      [[0.006, 0.0425, -0.0055], 0.0076, [26, -4, 58]],
    ],
  },
  1: {
    bent: [2, 8, 18, 28],
    curl: [1, 1, 1, 1],
    spread: [-14, -5, 2, 9],
    thumb: [
      [[-0.034, 0.0385, 0.014], 0.0103, [4, 52, 24]],
      [[-0.016, 0.0455, 0.0128], 0.0094, [8, 16, 34]],
      [[0.007, 0.0475, 0.009], 0.0076, [12, 0, 36]],
    ],
  },
}
/** the corners of the cage across the back of a hand, from the little finger to the thumb */
const columns = [-1, -0.5, 0, 0.5, 1] as const

/** Her hands. Each is a single skin that starts deep within the sleeve and parts into five fingers. */
export default class Hands extends CarvedSegment<CarvedMesh & {readonly pose: Pose}> {
  override apply() {
    for (const side of sides) {
      this.hand(side)
    }
  }

  /** what is cut into the skin, nothing in realtime */
  protected relief(_fingers: ReadonlyArray<ReadonlyArray<Joint>>): Relief | undefined {
    return undefined
  }

  private across(side: Side, along: number, wide: number, thick: number, high: number): Section {
    // The outer knuckles lie farther back.
    const bow = along > -0.02 ? 0.007 : 0
    return this.section((x, y) => this.mesh.pose.onHand(side, along - bow * x * x, wide * slack * x, high + thick * slack * y))
  }

  private finger(side: Side, index: number): Array<Joint> {
    const [long, half, behind] = fingers[index]
    const {bent: turns, curl, spread} = gestures[side]
    const bent = turns.map(degrees => degrees * curl[index])
    const [start, wide] = palm.at(-1)!
    const aside = degreesToRadians(spread[index])
    let [along, across, lift] = [start - behind, (index - 1.5) / 2 * wide, 0.013]
    let from = 0
    return joints.map(([share, thin], i) => {
      const down = degreesToRadians(bent[i])
      const step = (share - from) * long
      from = share
      along += step * cos(down) * cos(aside)
      across += step * cos(down) * sin(aside)
      lift -= step * sin(down)
      return this.joint(side, [along, across, lift], half * thin, [(bent[i] + (bent[i + 1] ?? bent[i])) / 2, spread[index], 0])
    })
  }

  private hand(side: Side) {
    const cage = new Cage
    const loops = [this.wrist(side), ...palm.map(([along, wide, thick, high]) => this.across(side, along, wide, thick, high))].map(section => section.map(point => cage.vertex(point)))
    cage.face(loops[0].toReversed(), 'palm')
    for (let i = 1; i < loops.length; i++) {
      // The thumb comes out of the edge of the palm.
      cage.join(loops[i - 1], loops[i], 'palm', i === 3 ? [4] : [])
    }
    const edge = loops.at(-1)!
    const roots = [...fingers.map((_, i) => [edge[i], edge[i + 1], edge[8 - i], edge[9 - i]]), [loops[3][4], loops[2][4], loops[2][5], loops[3][5]]]
    const digits = [...fingers.map((_, i) => this.finger(side, i)), gestures[side].thumb.map(joint => this.joint(side, ...joint))]
    for (const [i, digit] of digits.entries()) {
      cage.grow(roots[i], digit.map(around), `finger ${i}`)
    }
    cage.carve(this.mesh.carving, {relief: this.relief(digits)})
  }

  private joint(side: Side, [along, across, lift]: Place, half: number, turn: Turn): Joint {
    const {pose} = this.mesh
    const point = pose.onHand(side, along, across, lift)
    const [bent, spread, rolled] = turn.map(degreesToRadians)
    const flat = pose.onHand(side, along + 0.001, across, lift).sub(point).normalize()
    const up = pose.onHand(side, along, across, lift + 0.001).sub(point).projectOnPlane(flat).normalize()
    const thumbward = pose.onHand(side, along, across + 0.001, lift).sub(point).projectOnPlane(flat).projectOnPlane(up).normalize()
    const ahead = flat.multiplyScalar(cos(spread)).addScaledVector(thumbward, sin(spread))
    const beside = thumbward.multiplyScalar(1 / cos(spread)).addScaledVector(ahead, -sin(spread) / cos(spread))
    const back = up.clone().multiplyScalar(cos(bent)).addScaledVector(ahead, sin(bent))
    return {
      along: ahead.multiplyScalar(cos(bent)).addScaledVector(up, -sin(bent)),
      back: back.clone().multiplyScalar(cos(rolled)).addScaledVector(beside, sin(rolled)),
      beside: beside.multiplyScalar(cos(rolled)).addScaledVector(back, -sin(rolled)),
      half: half * grown,
      point,
    }
  }

  /** a loop over the back of the hand and below the palm, each of its corners by how far it is toward the thumb and up, from -1 to 1 */
  private section(corner: (x: number, y: number) => Vector3): Section {
    const over = columns.map(x => [x, 1 - 0.42 * x * x] as const)
    return [...over.map(([x, y]) => corner(x, y)), ...over.toReversed().map(([x, y]) => corner(x, -y))]
  }

  /** a section of the arm in the middle of its sleeve */
  private wrist(side: Side): Section {
    const {pose} = this.mesh
    const {point, tangent} = pose.arm(side).line.at(0.86)
    const hand = this.joint(side, [-0.085, 0, 0.0165], 0, [0, 0, 0])
    const beside = hand.beside.projectOnPlane(tangent).normalize()
    const back = hand.back.projectOnPlane(tangent).projectOnPlane(beside).normalize()
    return this.section((x, y) => point.clone().addScaledVector(beside, 0.0215 * grown * slack * x).addScaledVector(back, 0.018 * grown * slack * y))
  }
}
