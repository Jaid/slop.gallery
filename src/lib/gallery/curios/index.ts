import Brie from './banquet/Brie.ts'
import Cracker from './banquet/Cracker.ts'
import Grapes from './banquet/Grapes.ts'
import LatticePie from './banquet/LatticePie.ts'
import RoastTurkey from './banquet/RoastTurkey.ts'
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
/** The other four servings, including three separate crackers next to the cheese. None steers alchemy. */
export const banquetFood = [new RoastTurkey, new Brie, new Cracker(1, 0.087, -0.063, 0.16), new Cracker(2, 0.102, 0.019, 0.78), new Cracker(3, 0.044, 0.083, -0.41), new Grapes, new LatticePie] as const
/** every curio lying about the gallery when a game begins */
export const curios = [pumpkin, hatchet, helmet, paintingSet, paletteKnife, bowler, ...banquetFood] as const

export type {default as Curio} from './base/Curio.ts'
