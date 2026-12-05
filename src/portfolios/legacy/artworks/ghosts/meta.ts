import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}
import characters from './narration.json'
import audio from './narration.opus'

export default {
  title: 'The Last Course Refuses to End',
  creator: 'Ectoplasmic Catering Collective',
  description: 'Dinner ran long. By approximately four centuries. No guest will admit who ordered the bottomless spectral linguine.',
  source: image,
  narration: {
    audio,
    characters,
  },
  ratio: '4:3',
} satisfies ArtworkMeta
