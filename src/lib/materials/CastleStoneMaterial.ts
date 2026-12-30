import type {Stone} from './bastion/index.ts'

import {MeshStandardNodeMaterial} from 'three/webgpu'

import {castleStone, castleStoneFinish} from './castleStone.ts'
import {heightNormal} from './filters.ts'

/** The Bastion’s dry stone (by default {@link castleStone}): one material for every wall, vault and floor of the passages. */
export default class CastleStoneMaterial extends MeshStandardNodeMaterial {
  /** The Studio keeps the original finish. */
  constructor(stone: Stone = castleStone()) {
    super(castleStoneFinish)
    this.colorNode = stone.color
    this.roughnessNode = stone.roughness
    this.normalNode = stone.normal ?? heightNormal(stone.height)
  }
}
