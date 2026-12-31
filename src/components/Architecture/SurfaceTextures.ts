import type {Texture} from 'three/webgpu'

import {surfaceTexture} from '#src/components/Scene/materials.ts'
import {size as stoneSize} from '#src/components/Scene/stone.ts'
import MadeOnDemand from '#src/lib/materials/base/MadeOnDemand.ts'
import pixelField from '#src/lib/materials/pixelFields/index.ts'

/** The plaster, stone and wood textures the gallery’s walls and rooms share, filtered at `anisotropy`: each is made the first time a wall or a room asks for it, so the rooms out of the world’s reach never make theirs. */
export default class SurfaceTextures extends MadeOnDemand {
  constructor(private readonly anisotropy: number) {
    super()
  }

  get plaster(): Texture {
    return this.once('plaster', () => surfaceTexture('plaster', this.anisotropy))
  }

  get stone(): Texture {
    const tile = pixelField('stone', {
      anisotropy: this.anisotropy,
      blank: [201, 195, 177, 255],
      color: true,
      height: stoneSize,
      width: stoneSize,
    })
    tile.repeat.set(8, 8)
    return tile
  }

  get wood(): Texture {
    return this.once('wood', () => surfaceTexture('wood', this.anisotropy))
  }
}
