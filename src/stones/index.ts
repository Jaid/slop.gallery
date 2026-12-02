import type {StoneId} from './lib/stoneIds.ts'
import type {Material} from 'three/webgpu'

import AlabasterStoneMaterial from './alabaster/AlabasterStoneMaterial.ts'
import EstremozStoneMaterial from './estremoz/EstremozStoneMaterial.ts'
import LapisStoneMaterial from './lapis/LapisStoneMaterial.ts'
import LarvikiteStoneMaterial from './larvikite/LarvikiteStoneMaterial.ts'
import MalachiteStoneMaterial from './malachite/MalachiteStoneMaterial.ts'
import ObsidianStoneMaterial from './obsidian/ObsidianStoneMaterial.ts'
import PorphyryStoneMaterial from './porphyry/PorphyryStoneMaterial.ts'
import RapakiviStoneMaterial from './rapakivi/RapakiviStoneMaterial.ts'
import SawnStoneMaterial from './sawn/SawnStoneMaterial.ts'
import StatuarioStoneMaterial from './statuario/StatuarioStoneMaterial.ts'
import VerdantiqueStoneMaterial from './verdantique/VerdantiqueStoneMaterial.ts'
import VeronaStoneMaterial from './verona/VeronaStoneMaterial.ts'
import WeserStoneMaterial from './weser/WeserStoneMaterial.ts'

/** The material of every stone there is by its id, unbuilt, in the order of `stoneIds`; the first is the default seed’s. */
export const stones = {
  sawn: SawnStoneMaterial,
  statuario: StatuarioStoneMaterial,
  porphyry: PorphyryStoneMaterial,
  larvikite: LarvikiteStoneMaterial,
  weser: WeserStoneMaterial,
  verdantique: VerdantiqueStoneMaterial,
  alabaster: AlabasterStoneMaterial,
  estremoz: EstremozStoneMaterial,
  obsidian: ObsidianStoneMaterial,
  lapis: LapisStoneMaterial,
  malachite: MalachiteStoneMaterial,
  verona: VeronaStoneMaterial,
  rapakivi: RapakiviStoneMaterial,
} as const satisfies Record<StoneId, new () => Material>

/** Builds the material of a stone, a new one for every call. */
export function createStone(id: StoneId): Material {
  const Stone = stones[id]
  return new Stone
}

export type {StoneId} from './lib/stoneIds.ts'
