import type {StoneId} from './lib/stoneIds.ts'
import type {Material} from 'three/webgpu'

import AlabasterStoneMaterial from './alabaster/AlabasterStoneMaterial.ts'
import EstremozStoneMaterial from './estremoz/EstremozStoneMaterial.ts'
import LapisLazuliStoneMaterial from './lapis-lazuli/LapisLazuliStoneMaterial.ts'
import LarvikiteStoneMaterial from './larvikite/LarvikiteStoneMaterial.ts'
import NephriteStoneMaterial from './nephrite/NephriteStoneMaterial.ts'
import OrthocerasStoneMaterial from './orthoceras/OrthocerasStoneMaterial.ts'
import PaesinaStoneMaterial from './paesina/PaesinaStoneMaterial.ts'
import PorphyryStoneMaterial from './porphyry/PorphyryStoneMaterial.ts'
import SawnStoneMaterial from './sawn/SawnStoneMaterial.ts'
import StatuarioStoneMaterial from './statuario/StatuarioStoneMaterial.ts'
import TigerIronStoneMaterial from './tiger-iron/TigerIronStoneMaterial.ts'
import VerdantiqueStoneMaterial from './verdantique/VerdantiqueStoneMaterial.ts'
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
  'lapis-lazuli': LapisLazuliStoneMaterial,
  'tiger-iron': TigerIronStoneMaterial,
  orthoceras: OrthocerasStoneMaterial,
  paesina: PaesinaStoneMaterial,
  nephrite: NephriteStoneMaterial,
} as const satisfies Record<StoneId, new () => Material>

/** Builds the material of a stone, a new one for every call. */
export function createStone(id: StoneId): Material {
  const Stone = stones[id]
  return new Stone
}

export type {StoneId} from './lib/stoneIds.ts'
