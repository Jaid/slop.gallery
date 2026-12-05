import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'The Gleaners of Lot C',
  creator: 'Jean-François Millepied',
  description: 'Bent beneath the evening sun, the humble gather what the drive-through left behind. Nothing is wasted. Everything is salted.',
  source: image,
  ratio: '4:3',
} satisfies ArtworkMeta
