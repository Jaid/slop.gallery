import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'Astronaut Riding a Horse',
  year: 2022,
  source: image,
  ratio: '1:1',
} satisfies ArtworkMeta
