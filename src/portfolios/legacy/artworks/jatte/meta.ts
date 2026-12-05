import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'A Sunday Afternoon on the Island of La Grande Jatte, Mostly Ducks',
  creator: 'Georges Seurquack',
  description: 'Ten thousand patient dots record a perfect afternoon of promenades, parasols and crumbs. One bread roll is out for a walk. Nobody finds this unusual.',
  source: image,
  ratio: '4:3',
} satisfies ArtworkMeta
