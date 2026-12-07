import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'No Longer',
  creator: 'Paintify / Muse Image 1.0',
  description: 'A girl in a striped skirt holds a hand to her chin and looks out of the picture. Behind her, the Twin Towers catch the light in long triangles of pale blue.',
  source: image,
  ratio: '16:9',
} satisfies ArtworkMeta
