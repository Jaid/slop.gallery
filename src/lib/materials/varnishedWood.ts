import {surfaceTexture} from '#src/components/Scene/materials.ts'

import WoodFloorMaterial from './WoodFloorMaterial.ts'

/** how far one repeat of the wood’s texture reaches along x and z, in meters */
const woodRepeat = [4, 8] as const

/** The Cell’s floor: varnished wood, mirroring the room through a blur where `reflections` lets it, for a plane whose UVs are world meters, the grain along z; released with its texture. */
export default function createVarnishedWood(anisotropy: number, reflections: boolean) {
  const texture = surfaceTexture('wood', anisotropy)
  texture.repeat.set(1 / woodRepeat[0], 1 / woodRepeat[1])
  const material = new WoodFloorMaterial(texture, reflections)
  return {
    material,
    dispose() {
      material.dispose()
      texture.dispose()
    },
  }
}
