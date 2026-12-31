import type {HslSpread} from '../seededHsl.ts'
import type {Channels} from 'okhsl'

import {environmentRandom, isDefaultSeed} from '../environmentSeed.ts'
import {seededHsl} from '../seededHsl.ts'

/** the wool of the Hallway’s fitted carpet in OkHSL, a deep teal in the default environment */
export const hallwayCarpetColor = [190, 38, 36] as const satisfies Channels
/** how far the wool may stray from {@link hallwayCarpetColor} in OkHSL, either way: all round the hue circle, but only a little in lightness */
export const hallwayCarpetSpread = {
  hue: 180,
  lightness: 3,
} as const satisfies HslSpread

/** The stream the dye of the Hallway’s carpet is rolled from. */
export const hallwayCarpetRandom = (seed: number) => environmentRandom(seed).makeChild(['hallway', 'carpet'])

/** An OkHSL color as packed sRGB, moved just like the dye of the Hallway’s carpet, so whatever takes its hue keeps matching it in every environment. */
export const withHallwayCarpet = (color: Readonly<Channels>, seed: number) => seededHsl(color, hallwayCarpetRandom(seed), isDefaultSeed(seed) ? {} : hallwayCarpetSpread)
/** The dye of the Hallway’s carpet as packed sRGB: {@link hallwayCarpetColor}, which the seed moves up to {@link hallwayCarpetSpread}, except in the default environment. */
export const hallwayCarpet = (seed: number) => withHallwayCarpet(hallwayCarpetColor, seed)
