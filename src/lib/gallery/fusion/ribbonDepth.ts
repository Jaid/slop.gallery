import type {Node} from 'three/webgpu'

import {cameraFar, cameraNear, cameraViewMatrix, perspectiveDepthToViewZ, positionView, smoothstep, vec4} from 'three/tsl'

import {warpedScreenUV} from '../../rendering/screenWarp.ts'
import SharedViewportDepthNode from '../../rendering/SharedViewportDepthNode.ts'

// A single depth copy shared by the trails and the bowed tethers after the warp and before the glass orb they end in.
const backdrop = perspectiveDepthToViewZ(new SharedViewportDepthNode(warpedScreenUV().uv), cameraNear, cameraFar)
/** Use the portal’s soft depth test to hide behind the *visible* work, not its unbent silhouette. */
export const unhidden = smoothstep(0, 0.04, positionView.z.sub(backdrop))
/** Where the fragment lies to the camera-facing disc of a portal at `center` with the given `radius`, which writes no depth: how far `outside` its outline and how far `past` it, away from the camera, both from 0 to 1. */
export function beside(center: Node<'vec3'>, radius: Node<'float'>) {
  const portal = cameraViewMatrix.mul(vec4(center, 1))
  const seen = positionView.xy.mul(portal.z.div(positionView.z.min(-1e-3)))
  return {
    outside: smoothstep(0.93, 1.04, seen.distance(portal.xy).div(radius.max(1e-4))),
    past: smoothstep(0, 0.04, portal.z.sub(positionView.z)),
  }
}
