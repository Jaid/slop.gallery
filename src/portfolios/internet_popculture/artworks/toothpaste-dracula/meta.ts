import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'Toothpaste Dracula',
  creator: 'Paintify / Muse Image 1.0',
  description: 'The count folds his arms beside the toothbrushes, a ribbon of striped toothpaste at his feet. His collar has two magnificent points. His smile reveals neither fang.',
  source: image,
  ratio: '3:4',
} satisfies ArtworkMeta
