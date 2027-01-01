import type LodgeCarpet from './base/LodgeCarpet.ts'
import type {CarpetId} from './lib/carpetIds.ts'

/** Every carpet there is by its id, in the order of `carpetIds`, each in a chunk of its own, so a page only downloads the one on the floor. */
const loaders: Record<CarpetId, () => Promise<{default: new () => LodgeCarpet}>> = {
  lozenge: () => import('./lozenge/LozengeCarpet.ts'),
  heirloom: () => import('./heirloom/HeirloomCarpet.ts'),
  heriz: () => import('./heriz/HerizCarpet.ts'),
  'log-cabin': () => import('./log-cabin/LogCabinCarpet.ts'),
  'trail-map': () => import('./trail-map/TrailMapCarpet.ts'),
}

/** Downloads the carpet that goes by `id`. */
export async function loadCarpet(id: CarpetId): Promise<LodgeCarpet> {
  const {default: Carpet} = await loaders[id]()
  return new Carpet
}

export type {default as LodgeCarpet} from './base/LodgeCarpet.ts'
export type {CarpetId} from './lib/carpetIds.ts'
