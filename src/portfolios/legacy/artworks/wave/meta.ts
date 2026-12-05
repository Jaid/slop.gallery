import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'The Great Wave off Breakfast',
  creator: 'Katsushika Hokuspoon',
  description: 'Three fishermen of the flake guild brace themselves as the morning milk rises. The spoon in the distance watches, patient as a mountain.',
  source: image,
  ratio: '4:3',
} satisfies ArtworkMeta
