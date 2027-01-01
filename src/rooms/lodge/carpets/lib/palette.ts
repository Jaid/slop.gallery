import hsl from 'okhsl'

/** the dyes of the Lodge’s kilim, which the carpets after it keep to */
export const dyes = {
  charcoal: hsl.integer(48, 12, 13),
  cream: hsl.integer(88, 39, 81),
  ochre: hsl.integer(73, 77, 56),
  rust: hsl.integer(33, 85, 34.4),
  madder: hsl.integer(29, 82, 22),
  slate: hsl.integer(227, 22, 33),
} as const
