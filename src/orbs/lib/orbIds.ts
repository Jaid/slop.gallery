/** One pedestal per orb in the Vesper, in this order on seed zero. Layout and tool schemas need the IDs but not the shaders. */
export const randomOrbIds = ['spook', 'halloween', 'impasto', 'paint', 'frost', 'christmas'] as const
/** Horror is steered by the hatchet; the Transparent Orb is the machine’s stock and the glass left after fusion. Neither is exhibited. */
export const orbIds = [...randomOrbIds, 'horror', 'transparent'] as const
export type OrbId = typeof orbIds[number]
