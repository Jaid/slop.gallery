import {roughness, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

/** Keep the sheen from the lights but don’t trace a reflection of the artwork in every gold thread. */
export default abstract class WallFinish extends MeshStandardNodeMaterial {
  override mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
}
