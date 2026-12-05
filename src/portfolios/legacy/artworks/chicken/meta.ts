import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'The Creation of Chick',
  creator: 'Michelangallo',
  description: 'A colossal sun of a rooster descends from the heavens to bestow the spark of life upon the smallest of his kind. The chick is still deciding whether it wants it.',
  source: image,
  ratio: '16:9',
} satisfies ArtworkMeta
