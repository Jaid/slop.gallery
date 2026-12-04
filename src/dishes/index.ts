import type Dish from './base/Dish.ts'

/** Only the dishes dealt to this table download with the Banquet. */
export const dishes = {
  'cherry-cake': () => import('./cherry-cake/CherryCake.ts'),
  croissant: () => import('./croissant/Croissant.ts'),
  'roast-turkey': () => import('./roast-turkey/RoastTurkey.ts'),
  brie: () => import('./brie/Brie.ts'),
  grapes: () => import('./grapes/Grapes.ts'),
  'lattice-pie': () => import('./lattice-pie/LatticePie.ts'),
  honeycomb: () => import('./honeycomb/Honeycomb.ts'),
  'swan-cream-puff': () => import('./swan-cream-puff/SwanCreamPuff.ts'),
  'roast-bream': () => import('./roast-bream/RoastBream.ts'),
  'creme-caramel': () => import('./creme-caramel/CremeCaramel.ts'),
  pumpkin: () => import('./pumpkin/Pumpkin.ts'),
  'boiled-lobster': () => import('./boiled-lobster/Lobster.ts'),
  sourdough: () => import('./sourdough/Sourdough.ts'),
  pancakes: () => import('./pancakes/Pancakes.ts'),
} satisfies Record<string, () => Promise<{default: new () => Dish}>>

export type DishId = keyof typeof dishes
export const dishIds = Object.keys(dishes) as Array<DishId>

export async function loadDish(id: DishId): Promise<Dish> {
  const {default: Kind} = await dishes[id]()
  return new Kind
}

export {type default as Dish} from './base/Dish.ts'
