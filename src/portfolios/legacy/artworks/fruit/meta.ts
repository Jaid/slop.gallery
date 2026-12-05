import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}
import characters from './narration.json'
import audio from './narration.opus'

export default {
  title: 'The Algorithm Dreams of Fruit',
  creator: 'Generative Orchard No. 6',
  description: 'Synthetic produce contemplates whether humans can distinguish hunger from engagement. The banana has already accepted cookies.',
  source: image,
  narration: {
    audio,
    characters,
  },
  ratio: '4:3',
} satisfies ArtworkMeta
