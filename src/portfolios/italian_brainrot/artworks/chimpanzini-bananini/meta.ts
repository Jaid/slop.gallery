import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'Chimpanzini Bananini',
  creator: 'Paintify / Muse Image 1.0',
  description: 'A green chimpanzee sits for a portrait in a half-peeled banana. The yellow peel curls over his shoulders like the collar of a state robe, and he wears it with a perfectly straight face.',
  source: image,
  ratio: '3:4',
} satisfies ArtworkMeta
