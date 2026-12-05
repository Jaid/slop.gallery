import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}
import characters from './narration.json'
import audio from './narration.opus'

export default {
  title: 'Rooted in Absolutely Nothing',
  creator: 'Sylvia Nimbus',
  description: 'A tree with excellent aspirations and a rather relaxed relationship with the ground. The gardener has requested a ladder.',
  source: image,
  narration: {
    audio,
    characters,
  },
  ratio: '1:1',
} satisfies ArtworkMeta
