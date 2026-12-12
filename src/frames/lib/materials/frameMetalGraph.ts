import type {MetalGraph} from 'metal-materials'
import type {Node} from 'three/webgpu'

import {createMetalGraph} from 'metal-materials'

import {frameSurface} from './frameAttributes.ts'

type Float = Node<'float'>

/**
 * The graph of a metal on a frame, polished on its ridges and gathering grime in its hollows, from the moulding’s `cavity` (−1 on a sharp ridge to 1 deep in a hollow) or a cavity of its own, like one a carving deepens, and `hollow`, further hollows of its own.
 */
export function createFrameMetalGraph(cavity: Float = frameSurface().cavity, hollow?: Float) {
  const hollows = cavity.smoothstep(0.1, 0.8)
  return createMetalGraph({
    polish: cavity.mul(-1).smoothstep(0.15, 0.7),
    grime: hollow ? hollows.max(hollow) : hollows,
  })
}

let shared: MetalGraph | undefined

/** The graph every metal on a frame without a cavity of its own shares, so all of them compile one pipeline, whatever their finish. */
export default function frameMetalGraph() {
  shared ??= createFrameMetalGraph()
  return shared
}
