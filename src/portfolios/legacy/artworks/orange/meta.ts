import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}
import characters from './narration.json'
import audio from './narration.opus'

export default {
  title: 'A Slightly Larger Tomorrow',
  creator: 'The Department of Lobbys',
  description: 'The village had asked for a little more sunshine. The universe, as usual, misunderstood the brief.',
  source: image,
  narration: {
    audio,
    characters,
  },
  ratio: '1:1',
} satisfies ArtworkMeta
