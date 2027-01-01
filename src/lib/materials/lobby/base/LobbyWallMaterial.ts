import {roughness, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

/** A finish of the Lobby’s walls or of the trim that frames them. All its relief is in the normal, so pictures hang flat on it. */
export default abstract class LobbyWallMaterial extends MeshStandardNodeMaterial {
  constructor(name: string) {
    super({name})
    // No sharp screen-space reflections of the frames in a fillet a few pixels wide.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }
}
