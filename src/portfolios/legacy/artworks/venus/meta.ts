import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'The Birth of Venus Flytrap',
  creator: 'Sandro Botanicelli',
  description: 'Born of sea foam and blown ashore by the winds, the goddess of carnivorous love arrives hungry. The attendant brought a cloak and, wisely, a snack.',
  source: image,
  ratio: '4:3',
} satisfies ArtworkMeta
