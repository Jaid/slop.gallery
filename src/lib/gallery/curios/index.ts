import Bowler from './bowler/Bowler.ts'
import Hatchet from './hatchet/Hatchet.ts'
import Helmet from './helmet/Helmet.ts'
import PaintingSet from './paintingSet/PaintingSet.ts'
import PaletteKnife from './paletteKnife/PaletteKnife.ts'

export const hatchet = new Hatchet
export const helmet = new Helmet
export const paintingSet = new PaintingSet
export const paletteKnife = new PaletteKnife
export const bowler = new Bowler
/** the one-off curios with fixed starting places; the Banquet deals its pickups separately */
export const curios = [hatchet, helmet, paintingSet, paletteKnife, bowler] as const

export type {default as Curio} from './base/Curio.ts'
