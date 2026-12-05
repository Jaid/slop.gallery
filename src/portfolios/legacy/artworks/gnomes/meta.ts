import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'The Night Watering',
  creator: 'Rembrandt van Rake',
  description: 'The garden militia marches out at dusk to defend the begonias. Their captain has never once explained what they are guarding them from.',
  source: image,
  ratio: '4:3',
} satisfies ArtworkMeta
