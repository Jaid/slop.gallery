import Bowler from './bowler/Bowler.ts'
import Hatchet from './hatchet/Hatchet.ts'
import Helmet from './helmet/Helmet.ts'
import PaintingSet from './paintingSet/PaintingSet.ts'
import PaletteKnife from './paletteKnife/PaletteKnife.ts'
import Pumpkin from './pumpkin/Pumpkin.ts'

export const pumpkin = new Pumpkin
export const hatchet = new Hatchet
export const helmet = new Helmet
export const paintingSet = new PaintingSet
export const paletteKnife = new PaletteKnife
export const bowler = new Bowler
/** curios mounted by Props; the other servings on the Banquet table load with the room */
export const curios = [pumpkin, hatchet, helmet, paintingSet, paletteKnife, bowler] as const

export type {default as Curio} from './base/Curio.ts'
