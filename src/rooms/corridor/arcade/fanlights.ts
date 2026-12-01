import {corridorArcade} from '#src/lib/gallery/corridor.ts'

/** Each bay has its own cartoon. Opposite lights use the same cuts of glass, reversed. All of them share one mipmapped sheet. */
export const columns = 4
/** The last cell is the amber transom over the clear Lodge pane. */
export const transomIndex = corridorArcade.bays.length
export const rows = Math.ceil((transomIndex + 1) / columns)
export const plateWidth = 1024
export const plateHeight = 512
