import type {Section} from '../lib/sections.ts'
import type {Vector3} from 'three/webgpu'

/** The rounding pulls a skin in from the corners of its cage, so those stand out by as much. */
export const slack = 1.09

/** a joint of a finger or a toe */
export type Joint = {
  /** toward its tip */
  along: Vector3
  /** out of its nail */
  back: Vector3
  /** toward the thumb or the little toe */
  beside: Vector3
  /** half as thick as it is there */
  half: number
  point: Vector3
}

/** the four corners of the cage around a joint */
export const around = ({back, beside, half, point}: Joint): Section => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => point.clone().addScaledVector(beside, x * half * slack).addScaledVector(back, y * half * slack))
