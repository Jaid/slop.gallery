import type {GrowthRings} from './WoodFinish.ts'

/** What a wood’s shader looks up instead of working it out for every pixel, see `fields.ts`. */
export type WoodField = 'fibers' | 'figure' | 'stock'
/** every field’s RGBA texels, layer after layer */
export type WoodFields = Record<WoodField, Uint8Array<ArrayBuffer>>

/** the kinds of growth rings in the order of the stock’s layers */
export const stockLayers: ReadonlyArray<GrowthRings> = ['porous', 'soft', 'even']
/** how many growth rings the stock holds before it repeats */
export const stockYears = 64
/** the texels of every field along the fibers and across them, and its layers */
export const fieldSizes = {
  stock: [512, 1024, stockLayers.length],
  fibers: [512, 1024, 1],
  figure: [512, 512, 1],
} as const satisfies Record<WoodField, readonly [along: number, across: number, layers: number]>
/** the average of every field, which it holds all over until it is made, so woods already have their color by then */
export const blanks: Record<WoodField, readonly [red: number, green: number, blue: number, alpha: number]> = {
  stock: [65, 128, 123, 255],
  fibers: [127, 28, 44, 128],
  figure: [118, 129, 55, 3],
}
