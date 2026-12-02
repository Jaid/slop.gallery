import type {Amount} from './canvasSurface.ts'
import type {Node} from 'three/webgpu'

import {insideBy} from '#src/lib/materials/filters.ts'

import {amountNode} from './canvasSurface.ts'

type Float = Node<'float'>

/** The share of a pixel `pixel` wide that a thread of `halfWidth` covers at `distance` from its middle, never drawn narrower than the pixel but no darker over it than the thread is wide, so threads too fine to draw settle to their average instead of crawling. Distances that jump between neighbors, like those to features picked per cell, filter by the pixel rather than by their own derivatives. */
export const threadCoverage = (distance: Float, halfWidth: Amount, pixel: Float) => {
  const half = amountNode(halfWidth)
  return insideBy(distance.sub(half.max(pixel.mul(0.5))), pixel).mul(half.mul(2).div(pixel.max(1e-7)).min(1))
}
