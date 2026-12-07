import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'Smooth Operator',
  creator: 'Paintify / Muse Image 1.0',
  description: 'Coffee in one hand, a man holds a folded umbrella level with the other. The bench is empty, but the pigeon prefers its perch.',
  source: image,
  ratio: '4:3',
} satisfies ArtworkMeta
