import type {Vector3} from 'three/webgpu'

import {Euler} from 'three/webgpu'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {v} from '../lib/sections.ts'

export const bell = (d: number, width: number) => Math.exp(-((d / width) ** 2))
export const sides = [-1, 1] as const
export type Point = readonly [x: number, y: number, z: number]

/** Work in the head’s own frame, the eyes on the horizontal, the nose on the vertical. Bow the head toward one shoulder and turn the chin aside. */
export default abstract class Portrait extends CarvedSegment {
  readonly center = v(0.06, 3, -0.035)
  readonly hinge = new Euler(-0.335, 0, 0)
  readonly pose = new Euler(0.218, 0.235, 0.184, 'YXZ')

  at(x: number, y: number, z: number) {
    return this.incline(v(x, y, z))
  }

  incline(p: Vector3) {
    return p.applyEuler(this.pose).add(this.center)
  }

  /** Each face stoops a little to look down on a visitor. The dead one hinges just behind its eyes. */
  winter(x: number, y: number, z: number) {
    return this.incline(v(x, y, z + 0.59).applyEuler(this.hinge).add(v(0, -0.024, -0.59)))
  }
}
