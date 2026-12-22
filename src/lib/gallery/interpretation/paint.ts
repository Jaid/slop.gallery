import type {Node} from 'three/webgpu'

import {cameraPosition, cameraProjectionMatrix, cameraViewMatrix, modelWorldMatrix, modelWorldMatrixInverse, vec2, vec3, vec4} from 'three/tsl'

// What the painting’s surface and its droplets share: both live in the space of the place the eye breaks the image at, its middle at the origin, z out of the image, all in the eye’s radii, and both take their colors off the painting as the camera sees it.

/** where the light the paint glints in comes from: from above, a little to the left, in front of the work */
export const key = [-0.33, 0.72, 0.61] as const
/** where the camera stands, in that space */
export const cameraAt = () => modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz
/** Where on the screen the camera sees `point`, in UV space around the screen’s middle. */
export const onScreen = (point: Node<'vec3'>) => {
  const clip = cameraProjectionMatrix.mul(cameraViewMatrix).mul(modelWorldMatrix.mul(vec4(point, 1)))
  return clip.xy.div(clip.w).mul(vec2(0.5, -0.5))
}
/** The point `p` of the image at rest. */
export const flat = (p: Node<'vec2'>) => vec3(p, 0)
