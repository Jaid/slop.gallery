import type {Node} from 'three/webgpu'

import {faceDirection, float, normalView, positionView, vec2} from 'three/tsl'

type Float = Node<'float'>

/** 1 while features of `size` meters span several pixels of the footprint, fading to 0 before they could alias. */
export const visibleDetail = (footprint: Float, size: Float | number) => {
  const meters = typeof size === 'number' ? float(size) : size
  return footprint.smoothstep(meters.mul(0.15), meters.mul(0.6)).oneMinus()
}

/** Like {@link heightNormal}, from how far the height rises across a pixel to the right and one down the screen, in meters, for heights whose slope is known better than from the neighboring pixels. */
export const riseNormal = (rise: Node<'vec2'>, normal: Node<'vec3'> = normalView) => {
  const sigmaX = positionView.dFdx()
  const sigmaY = positionView.dFdy()
  const r1 = sigmaY.cross(normal)
  const r2 = normal.cross(sigmaX)
  const determinant = sigmaX.dot(r1).mul(faceDirection)
  const gradient = determinant.sign().mul(rise.x.mul(r1).add(rise.y.mul(r2)))
  return determinant.abs().mul(normal).sub(gradient).normalize()
}

/**
 * View-space normal of a surface displaced by a procedural `height` in meters, tilting `normal`, the surface’s own view-space normal by default, or one already tilted, like by an analytic bevel.
 *
 * The built-in `bumpMap` differentiates by re-sampling textures at offset UVs, so procedural heights come out flat. This uses Mikkelsen’s surface gradient with the screen-space derivatives of the height instead, which works for any node, needs neither UVs nor tangents and scales with the true surface size.
 */
export const heightNormal = (height: Float, normal: Node<'vec3'> = normalView) => riseNormal(vec2(height.dFdx(), height.dFdy()), normal)
