import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}
import characters from './narration.json'
import audio from './narration.opus'

export default {
  title: 'Mona Coo Lisa',
  creator: 'Leonardo da Birb',
  description: 'Her enigmatic smile hides the fact she just stole your sandwich. A masterpiece of urban elegance and mild menace.',
  source: image,
  narration: {
    audio,
    characters,
  },
  ratio: '1:1',
} satisfies ArtworkMeta
