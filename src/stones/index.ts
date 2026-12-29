import type {StoneId} from './lib/stoneIds.ts'
import type {Material} from 'three/webgpu'

import AlabasterStoneMaterial from './alabaster/AlabasterStoneMaterial.ts'
import BathStoneMaterial from './bath/BathStoneMaterial.ts'
import CarnelianStoneMaterial from './carnelian/CarnelianStoneMaterial.ts'
import JadeiteStoneMaterial from './jadeite/JadeiteStoneMaterial.ts'
import OpalStoneMaterial from './opal/OpalStoneMaterial.ts'
import PietraSerenaStoneMaterial from './pietra-serena/PietraSerenaStoneMaterial.ts'
import SawnStoneMaterial from './sawn/SawnStoneMaterial.ts'
import StatuarioStoneMaterial from './statuario/StatuarioStoneMaterial.ts'
import TigersEyeStoneMaterial from './tigers-eye/TigersEyeStoneMaterial.ts'

/** The material of every stone there is by its id, unbuilt, in the order of `stoneIds`; the first is the default seed’s. */
export const stones = {
  sawn: SawnStoneMaterial,
  statuario: StatuarioStoneMaterial,
  alabaster: AlabasterStoneMaterial,
  'tigers-eye': TigersEyeStoneMaterial,
  carnelian: CarnelianStoneMaterial,
  opal: OpalStoneMaterial,
  'pietra-serena': PietraSerenaStoneMaterial,
  jadeite: JadeiteStoneMaterial,
  bath: BathStoneMaterial,
} as const satisfies Record<StoneId, new () => Material>

/** Builds the material of a stone, a new one for every call. */
export function createStone(id: StoneId): Material {
  const Stone = stones[id]
  return new Stone
}

export type {StoneId} from './lib/stoneIds.ts'
