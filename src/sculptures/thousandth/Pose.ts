import type Crane from './Crane.ts'
import type {Vector3} from 'three/webgpu'

import Path from '../lib/Path.ts'
import {v} from '../lib/sections.ts'
import {standard} from './Crane.ts'

/** 1 for her left, -1 for her right */
export type Side = -1 | 1
export const sides = [-1, 1] as const

/** how large she is next to the lengths given for her, which are those of a child of six */
export const grown = 1.29

/** where a hand starts, from its knuckles and out of the down */
const heel = {
  along: -0.085,
  lift: 0.0145,
} as const
/** from the elbow to the wrist of a child of six */
const forearm = 0.19
/** from the shoulder to the elbow */
const upperArm = 0.222

/** How the child lies on the back of the crane: where her joints are. She is asleep. Her left arm still lies around its neck, the right one has slipped off to the side. It lies on the shoulder of the living wing and hangs down limp from its edge. */
export default class Pose {
  /** where the fingers of the hand that hangs in the air would point if they were stretched out */
  private readonly down = v(0.03, -1, -0.03).normalize()

  /** where its back faces */
  private readonly out = v(-0.42, 0, 0.9).projectOnPlane(this.down).normalize()

  /** where its thumb is */
  private readonly thumbward = this.out.clone().cross(this.down)

  constructor(private readonly crane: Crane) {}

  /** Her shins hang down over the flanks of the crane, both equally long. */
  ankle(side: Side) {
    const knee = this.knee(side)
    return this.crane.on(0.128, side * 0.98, 0.075).sub(knee).setLength(0.25 * grown).add(knee)
  }

  /** the line of an arm, from within her back over the shoulder and the elbow to the wrist, and the share of it where the elbow is */
  arm(side: Side) {
    const [shoulder, elbow, wrist] = [this.shoulder(side), this.elbow(side), this.wrist(side)]
    // The right one bows around the edge of the wing, or its sleeve would break at the elbow.
    const over = side > 0 ? v(0.016, -0.01, -0.01) : v(-0.008, 0.008, 0.002)
    const halfway = side > 0 ? this.onBreast(0.195, -0.075, 0.046) : elbow.clone().lerp(wrist, 0.6).add(over)
    const course = [this.crane.on(0.452, side * 0.4, 0.045), shoulder, shoulder.clone().lerp(elbow, 0.55).add(over), elbow, halfway, wrist]
    const line = Path.through(course, course.map(() => (side > 0 ? v(0, 1, 0.1) : v(0, 0.5, 1))))
    return {
      elbow: line.passing(3),
      line,
    }
  }

  elbow(side: Side) {
    return side > 0 ? this.crane.on(0.474, 1.62, 0.066) : this.shoulder(side).addScaledVector(v(-0.7, -0.76, 0.36).normalize(), upperArm * grown)
  }

  /** where her shins and the backs of her feet face */
  front(side: Side) {
    return v(side * -0.25, -0.1, 0.96)
  }

  knee(side: Side) {
    return this.crane.on(0.218, side * 0.98, 0.05)
  }

  /** A place on the breast of the crane, where her left hand lies: how far toward the crane’s left, how far up and how far out of the down. */
  onBreast(aside: number, up: number, lift: number) {
    const {crane} = this
    const at = 0.512 + up / standard
    const radius = crane.on(at, Math.PI).distanceTo(crane.frame(at).point)
    return crane.on(at, Math.PI - aside / radius, lift)
  }

  /** A place of a hand: how far from its knuckles toward the fingertips, how far from its middle toward the thumb and how far out of its back, in the measures of a child of six. The left one lies flat on the breast, so it bends along with that. */
  onHand(side: Side, along: number, across: number, lift: number): Vector3 {
    if (side > 0) {
      return this.onBreast((0.012 - along) * grown, (across + 0.4 * along) * grown, lift * grown)
    }
    return this.wrist(side).addScaledVector(this.down, (along - heel.along) * grown).addScaledVector(this.thumbward, across * grown).addScaledVector(this.out, (lift - heel.lift) * grown)
  }

  shoulder(side: Side) {
    const {crane} = this
    // The weight of the arm that hangs down pulls the right one along.
    return side > 0 ? crane.on(0.453, 0, 0.062).addScaledVector(crane.frame(0.45).side, 0.118) : crane.on(0.453, -0.84, 0.05)
  }

  /** a place above her knee that lies in the down, where her legs start under the gown */
  thigh(side: Side) {
    return this.crane.on(0.24, side * 0.9, -0.03)
  }

  wrist(side: Side): Vector3 {
    return side > 0 ? this.onHand(side, heel.along, 0, heel.lift) : this.elbow(side).addScaledVector(v(0.02, -1, 0.03).normalize(), forearm * grown)
  }
}
