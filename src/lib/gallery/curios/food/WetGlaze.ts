import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {studioEnvironment} from '#src/lib/materials/metal.ts'

/** A thin wet film over a colored body. The juice and syrup catch the same softboxes as the gallery’s polished props, turned above the cut surface. */
export default class WetGlaze extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      vertexColors: true,
      roughness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.09,
      envMap: studioEnvironment,
      envMapIntensity: 1.15,
    })
    this.envMapRotation.x = Math.PI
  }
}
