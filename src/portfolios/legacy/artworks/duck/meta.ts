import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}
import characters from './narration.json'
import audio from './narration.opus'

export default {
  title: 'Apotheosis of the Rubber Duck',
  creator: 'Michelangelo di Slop',
  description: 'The sacred bath toy ascends to the celestial heavens, forever untethered from bathtubs, soapsuds, and mortality.',
  source: image,
  narration: {
    audio,
    characters,
  },
  ratio: '1:1',
} satisfies ArtworkMeta
