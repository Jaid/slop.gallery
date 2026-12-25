import type {Texture} from 'three/webgpu'

import hsl from 'okhsl'

import PlanarMirrorMaterial from './PlanarMirrorMaterial.ts'

/** Varnished wood in heavy mode, which mirrors the room through a blur; matte wood in fast mode. */
export default class WoodFloorMaterial extends PlanarMirrorMaterial {
  constructor(map: Texture, reflections = true) {
    super(map, {
      color: hsl.integer(67, 34, 70),
      roughness: reflections ? 0.15 : 0.72,
      reflection: reflections ? {
        strength: 0.2,
        grazingStrength: 0,
        gaussianBlur: 13,
        loss: 0,
      } : undefined,
    })
  }
}
