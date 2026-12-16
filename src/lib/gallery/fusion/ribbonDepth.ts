import {cameraFar, cameraNear, perspectiveDepthToViewZ, positionView, smoothstep} from 'three/tsl'

import {warpedScreenUV} from '../../rendering/screenWarp.ts'
import SharedViewportDepthNode from '../../rendering/SharedViewportDepthNode.ts'

// A single depth copy shared by the trails and the bowed glass tether after the warp and before the disc.
const backdrop = perspectiveDepthToViewZ(new SharedViewportDepthNode(warpedScreenUV().uv), cameraNear, cameraFar)
/** Use the portal’s soft depth test to hide behind the *visible* work, not its unbent silhouette. */
export const unhidden = smoothstep(0, 0.04, positionView.z.sub(backdrop))
