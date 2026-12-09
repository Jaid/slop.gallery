import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'Knight',
  year: 2026,
  source: image,
  ratio: '3:4',
} satisfies ArtworkMeta
