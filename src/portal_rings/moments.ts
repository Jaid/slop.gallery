/**
 * The moments of a fusion whose shockwave a portal ring draws, in the order they come: each ingredient’s beat introducing it in the ember, the ignition catching them in the whirl, the ring of silk’s landing as the intro ends, every turn of the images while the portal brews and the result flipping out.
 * The burst kindling the ember, the recoil of a fusion broken off and a fizzle’s pop are none of them: the glow draws their shockwaves by itself.
 */
export const ringMoments = ['introduction', 'catch', 'landing', 'brewing', 'climax'] as const

/** one of the moments of a fusion whose shockwave a portal ring draws */
export type RingMoment = typeof ringMoments[number]
