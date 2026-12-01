import Bowler from './bowler/Bowler.ts'
import {Fig, Pomegranate} from './food/Fruit.ts'
import Lobster from './food/Lobster.ts'
import Pancakes from './food/Pancakes.ts'
import {BreadSlice, Sourdough} from './food/Sourdough.ts'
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
/** every curio lying about the gallery when a game begins */
export const curios = [pumpkin, hatchet, helmet, paintingSet, paletteKnife, bowler, new Lobster, new Sourdough, new BreadSlice(0), new BreadSlice(1), new Pancakes, new Pomegranate(0), new Pomegranate(1), new Fig(0), new Fig(1)] as const

export type {default as Curio} from './base/Curio.ts'
