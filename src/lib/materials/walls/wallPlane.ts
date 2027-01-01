import type {Node} from 'three/webgpu'

import {cameraViewMatrix, normalView, normalWorldGeometry, positionWorld, select, vec2, vec3, vec4} from 'three/tsl'

import {heightNormal} from '../filters.ts'

/** Coordinates in meters, right and up on a wall, x and z on a slab. Take the pixel width here, before any pattern folds or repeats the plane. */
export function wallPlane() {
  const n = normalWorldGeometry
  const upright = n.y.abs().lessThan(0.7)
  const right = select(upright, vec3(n.z, 0, n.x.negate()), vec3(1, 0, 0)).normalize()
  const up = select(upright, vec3(0, 1, 0), vec3(0, 0, 1))
  const p = vec2(positionWorld.dot(right), positionWorld.dot(up)).toVar()
  const width = p.fwidth()
  const toView = (v: Node<'vec2'>) => cameraViewMatrix.mul(vec4(right.mul(v.x).add(up.mul(v.y)), 0)).xyz
  return {
    p,
    pixel: width.x.max(width.y),
    /** the directions of both coordinates in the world */
    right,
    up,
    toView,
    /** Tilt the surface by a known slope in the plane, over an optional fine-grained height field. */
    normal: (slope: Node<'vec2'>, grain?: Node<'float'>) => (grain ? heightNormal(grain) : normalView).sub(toView(slope)).normalize(),
  }
}
