import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}
import characters from './narration.json'
import audio from './narration.opus'

export default {
  title: 'Mona Ribbit',
  creator: 'Leonardo da Pond',
  description: 'She smiles because she knows something you don’t – mostly where the flies are and why your pond is inferior.',
  source: image,
  narration: {
    audio,
    characters,
  },
  ratio: '1:1',
} satisfies ArtworkMeta
