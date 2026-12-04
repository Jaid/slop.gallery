import type Plate from './base/Plate.ts'

/** Only the plates dealt to this table download with the Banquet. */
export const plates = {
  'scalloped-gilt': () => import('./scalloped-gilt/ScallopedGiltPlate.ts'),
  'cobalt-chain': () => import('./cobalt-chain/CobaltChainPlate.ts'),
} satisfies Record<string, () => Promise<{default: new () => Plate}>>

export type PlateId = keyof typeof plates
export const plateIds = Object.keys(plates) as Array<PlateId>

export async function loadPlate(id: PlateId): Promise<Plate> {
  const {default: Kind} = await plates[id]()
  return new Kind
}

export {type default as Plate} from './base/Plate.ts'
