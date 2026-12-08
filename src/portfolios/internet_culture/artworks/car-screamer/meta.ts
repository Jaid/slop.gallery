import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'Car',
  year: 2005,
  source: image,
  ratio: '4:3',
} satisfies ArtworkMeta
