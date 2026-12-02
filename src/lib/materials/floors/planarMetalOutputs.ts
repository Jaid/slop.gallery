import {roughness, vec2} from 'three/tsl'

import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

/** Keep the metal’s lighting, but don’t add a second, screen-space image of the room over its planar mirror. */
export const planarMetalOutputs = () => new MaterialOutputsNode({metalrough: vec2(0, roughness)})
