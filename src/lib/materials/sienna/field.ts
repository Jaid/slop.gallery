import {corniceBands, wallFace} from '#src/lib/gallery/architectureDimensions.ts'

// Plain numbers, as the workers that draw the dies fit them to the walls too and must not load the room for it.
/** the top of the chair rail, where the hangings start */
export const railTop = 1.4
/** the underside of the cornice in the main room, where they end */
export const corniceFoot = 5.5 - corniceBands[0].drop - corniceBands[0].height / 2
/** Half the width of the Sienna’s walls from corner to corner. Those of its vestibule are exactly half as wide, so a pattern mirrored about the middle of a wall that fits an even number of times into this length meets its own mirror image in every corner. */
export const halfWidth = 6 - wallFace
