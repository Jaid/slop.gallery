import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'Tree',
  creator: 'Paintify / Muse Image 1.0',
  description: 'Two amber eyes look out from a face of weathered bark. The longer you look for the tree, the longer the tree has to study you.',
  source: image,
  ratio: '1:1',
} satisfies ArtworkMeta
