import type {SiennaWallId} from './wallIds.ts'
import type {NodeMaterial} from 'three/webgpu'

import CordovanMaterial from './cordovan/CordovanMaterial.ts'
import LampasMaterial from './remaster/LampasMaterial.ts'
import StrataMaterial from './strata/StrataMaterial.ts'
import TunedDamaskMaterial from './tuned/TunedDamaskMaterial.ts'
import VoidedVelvetMaterial from './velvet/VoidedVelvetMaterial.ts'

/** The material of every proposal for the Sienna’s walls by its id, unbuilt, in the order of `siennaWallIds`. */
export const siennaWallMaterials = {
  tuned: TunedDamaskMaterial,
  lampas: LampasMaterial,
  velvet: VoidedVelvetMaterial,
  cordovan: CordovanMaterial,
  strata: StrataMaterial,
} as const satisfies Record<SiennaWallId, new () => NodeMaterial>

/** Builds the material of a proposal, a new one for every call, which all of the Sienna’s walls can share. */
export function createSiennaWall(id: SiennaWallId): NodeMaterial {
  const Wall = siennaWallMaterials[id]
  return new Wall
}

export type {SiennaWallId} from './wallIds.ts'
