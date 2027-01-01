import {roughness, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import MaterialOutputsNode from '../../rendering/MaterialOutputsNode.ts'
import {studioEnvironment} from '../studio.ts'

/** A flush wall finish. Glazed work can catch the same softbox highlights as the Vesper’s gilding through the arch. */
export default abstract class LobbyFinish extends MeshStandardNodeMaterial {
  constructor(name: string, glaze?: number) {
    super({name})
    if (glaze !== undefined) {
      this.envMap = studioEnvironment
      this.envMapIntensity = glaze
    }
    // Keep the metal lighting but don’t trace sharp reflections of the pictures in fillets only a few pixels wide.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }
}
