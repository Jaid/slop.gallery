import type {Texture} from 'three/webgpu'

import {MeshPhysicalNodeMaterial} from 'three/webgpu'

export default abstract class KnotMaterial extends MeshPhysicalNodeMaterial {
  /** Optional opaque interior, owned by this material and rendered beneath its shell on the same topology. */
  coreMaterial?: MeshPhysicalNodeMaterial
  /** How many times the shell is drawn, one right after the other. `instanceIndex` tells the passes apart, so a transparent shell can blend its layers in order. */
  passes = 1

  constructor(environment: Texture, envMapIntensity = 0.9) {
    super({
      envMap: environment,
      envMapIntensity,
    })
  }

  override dispose() {
    this.coreMaterial?.dispose()
    super.dispose()
  }
}
