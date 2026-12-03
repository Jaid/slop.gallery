import hsl from 'okhsl'

/** the colors of the Christmas Orb’s Christmas Eve, shared by its glass, its mood, its party effect and the Garland frame, as packed sRGB */
export const christmasColors = {
  /** fir needles in their own shade, a deep blue green */
  fir: hsl.integer(155, 75, 18),
  /** the fresh tips of the fir’s needles where the light catches them */
  firLight: hsl.integer(142, 70, 46),
  /** glossy lacquered red, like the baubles and the berries of holly */
  red: hsl.integer(25, 90, 45),
  /** red in its own shade, a deep wine */
  burgundy: hsl.integer(15, 80, 18),
  /** polished gold, like the star on top of the tree and the tinsel */
  gold: hsl.integer(80, 85, 75),
  /** gold in its own shade, an old brass */
  goldDeep: hsl.integer(70, 85, 55),
  /** the warm white of candles and fairy lights, a little under 2700 K */
  warm: hsl.integer(72, 95, 82),
  /** the amber of an old filament bulb */
  amber: hsl.integer(60, 100, 72),
  /** the green of a colored fairy light */
  green: hsl.integer(145, 90, 60),
  /** the blue of a colored fairy light, and the silver blue of frosted glass */
  blue: hsl.integer(255, 85, 62),
  /** frosted silver, like a bauble of mirrored glass */
  silver: hsl.integer(230, 20, 82),
  /** fresh snow */
  snow: hsl.integer(250, 25, 96),
  /** the deep blue of the night outside on Christmas Eve */
  night: hsl.integer(270, 70, 8),
} as const
