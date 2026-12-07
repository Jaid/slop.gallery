import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'Bombardiro Crocodilo',
  creator: 'Paintify / Muse Image 1.0',
  description: 'Two propellers carry a grinning crocodile through a sky of blue and ocher. The propellers blur, but every tooth sits perfectly still for the portrait.',
  source: image,
  ratio: '4:3',
} satisfies ArtworkMeta
