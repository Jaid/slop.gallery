import {MeshStandardNodeMaterial} from 'three/webgpu'

import {castleStone, castleStoneFinish} from './castleStone.ts'
import {heightNormal} from './filters.ts'

/** The Bastion’s dressed ashlar, dry (see {@link castleStone}): one material for every wall, vault and floor of the passages. */
export default class CastleStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super(castleStoneFinish)
    const stone = castleStone()
    this.colorNode = stone.color
    this.roughnessNode = stone.roughness
    this.normalNode = heightNormal(stone.height)
  }
}
