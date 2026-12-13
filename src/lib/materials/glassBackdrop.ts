import type {Material, Node} from 'three/webgpu'

import {cameraFar, cameraNear, linearDepth, perspectiveDepthToViewZ, screenUV, select} from 'three/tsl'
import {DepthTexture} from 'three/webgpu'

import ViewportDepthSnapshot from '../rendering/ViewportDepthSnapshot.ts'

/** One snapshot for the distance behind the glass and all its refracted rays. Three’s viewportSafeUV takes a separate full-size copy for every ray. */
export default function glassBackdrop(material: Material) {
  const depth = new ViewportDepthSnapshot(screenUV, null, new DepthTexture)
  material.addEventListener('dispose', () => depth.dispose())
  const surface = linearDepth()
  return {
    backdropViewZ: perspectiveDepthToViewZ(depth, cameraNear, cameraFar),
    // Don’t pull a foreground object, like the pane’s own frame, into the view through it.
    safeUV: (uv: Node<'vec2'>) => select(linearDepth(depth.sample(uv)).lessThan(surface), screenUV, uv),
  }
}
