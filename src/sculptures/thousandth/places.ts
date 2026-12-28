import type {Vector3} from 'three/webgpu'

import {degreesToRadians} from 'math'

import {v} from '../lib/sections.ts'

export type Point = readonly [x: number, y: number, z: number]

export const bell = (distance: number, width: number) => Math.exp(-((distance / width) ** 2))

export const vector = ([x, y, z]: Point) => v(x, y, z)

/** how the bed is turned on the socket: its head end stands farther back */
const yaw = degreesToRadians(-24)

/** The bed’s own frame: x runs from its head to its foot, y up and z toward the side the slippers are on. */
export const byBed = (x: number, y: number, z: number) => v(x, y, z).applyAxisAngle(v(0, 1, 0), yaw).add(v(-0.04, 0, -0.04))

/** the way back into the bed’s own frame */
export const inBed = (place: Vector3) => place.clone().sub(v(-0.04, 0, -0.04)).applyAxisAngle(v(0, 1, 0), -yaw)

/** half the length and breadth of the mattress, the heights of its underside and its top and how round its edges are */
export const mattress = {
  bottom: 0.36,
  breadth: 0.47,
  length: 1.06,
  round: 0.055,
  top: 0.56,
} as const

/** The rug beside the bed, in its frame: where its middle is, half its length and breadth, how round its corners are and how high its braids and the grooves between them are. */
export const rug = {
  breadth: 0.36,
  groove: 0.0075,
  length: 0.41,
  round: 0.13,
  top: 0.017,
  x: -0.55,
  z: 0.81,
} as const

/** the line that the sheet climbs from the bed and that the crane’s body goes on along */
export const climb: ReadonlyArray<Point> = [[0.33, 0.4, 0.15], [0.41, 0.84, 0.07], [0.45, 1.24, -0.14], [0.37, 1.62, -0.35], [0.24, 1.94, -0.38], [0.12, 2.24, -0.2], [0.04, 2.52, 0.04]]
