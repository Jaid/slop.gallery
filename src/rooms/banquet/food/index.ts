import Cake from './Cake.ts'
import {Brioche, Croissant} from './Pastries.ts'
import {Mustard, Sausage} from './Sausages.ts'
import Watermelon from './Watermelon.ts'

/** The individual pickups served with this room; the pumpkin is already mounted by Props. */
export const banquetFood = [new Cake, new Sausage(1), new Sausage(2), new Mustard, new Croissant, new Brioche, new Watermelon('upright'), new Watermelon('flat')] as const
