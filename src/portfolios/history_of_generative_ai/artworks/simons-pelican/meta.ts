import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'Simon’s Pelican',
  creator: 'Paintify / Muse Image 1.0',
  description: 'Simon Willison asks language models to draw a pelican riding a bicycle in SVG. Here the pelican has its wings on the handlebars and a fish along for the ride in the wicker basket.',
  source: image,
  ratio: '4:3',
} satisfies ArtworkMeta
