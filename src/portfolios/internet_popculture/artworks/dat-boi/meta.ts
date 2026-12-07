import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'Dat Boi',
  creator: 'Paintify / Muse Image 1.0',
  description: 'A green frog balances on an orange unicycle, one long arm held out as if to wave away applause. Here come dat boi.',
  source: image,
  ratio: '9:16',
} satisfies ArtworkMeta
