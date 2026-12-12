/**
 * The moments of a fusion whose shockwave a portal ring draws, in the order they come: the singularity tearing open in front of the work, the burst the ember emerges from to inhale the light it flung out, each ingredient’s beat introducing it in the ember, the ignition catching them in the whirl, the ring of silk’s landing as the intro ends, every turn of the images while the portal brews, the turn the outcome falls on, or the first after it, as the climax consumes the satellites, the result flipping out and the portal starting to vanish a pulse later, once it has delivered the result.
 * The recoil of a fusion broken off and a fizzle’s pop are none of them: the glow draws their shockwaves by itself.
 */
export const ringMoments = ['emergence', 'inhalation', 'introduction', 'catch', 'landing', 'brewing', 'consumption', 'climax', 'vanish'] as const

/** one of the moments of a fusion whose shockwave a portal ring draws */
export type RingMoment = typeof ringMoments[number]
