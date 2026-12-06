import type {Node} from 'three/webgpu'

import {faceDirection, float, normalView, positionView} from 'three/tsl'

type Float = Node<'float'>

/** 1 while features of `size` meters span several pixels of the footprint, fading to 0 before they could alias. */
export const visibleDetail = (footprint: Float, size: Float | number) => {
  const meters = typeof size === 'number' ? float(size) : size
  return footprint.smoothstep(meters.mul(0.15), meters.mul(0.6)).oneMinus()
}

/**
 * View-space normal of a surface displaced by a procedural `height` in meters, tilting `normal`, the surface’s own view-space normal by default, or one already tilted, like by an analytic bevel.
 *
 * The built-in `bumpMap` differentiates by re-sampling textures at offset UVs, so procedural heights come out flat. This uses Mikkelsen’s surface gradient with the screen-space derivatives of the height instead, which works for any node, needs neither UVs nor tangents and scales with the true surface size.
 */
export const heightNormal = (height: Float, normal: Node<'vec3'> = normalView) => {
  const sigmaX = positionView.dFdx()
  const sigmaY = positionView.dFdy()
  const r1 = sigmaY.cross(normal)
  const r2 = normal.cross(sigmaX)
  const determinant = sigmaX.dot(r1).mul(faceDirection)
  const gradient = determinant.sign().mul(height.dFdx().mul(r1).add(height.dFdy().mul(r2)))
  return determinant.abs().mul(normal).sub(gradient).normalize()
}
