import type {Vector3} from 'three/webgpu'

import {v} from '../lib/sections.ts'

const {cos, sin} = Math

/** Coordinates around a center whose axis is tilted, for what was made upright and hangs askew. */
export default class Frame {
  private readonly axis: Vector3
  private readonly front: Vector3
  private readonly right: Vector3

  constructor(private readonly center: Vector3, tilt: Vector3) {
    this.axis = tilt.clone().normalize()
    this.right = this.axis.clone().cross(v(0, 0, 1)).normalize()
    this.front = this.right.clone().cross(this.axis)
  }

  /** a place on a circle around the axis, by the direction from the front to the right */
  around(angle: number, radius: number, height: number) {
    return this.at(radius * sin(angle), height, radius * cos(angle))
  }

  at(x: number, y: number, z: number) {
    return this.center.clone().addScaledVector(this.right, x).addScaledVector(this.axis, y).addScaledVector(this.front, z)
  }
}
