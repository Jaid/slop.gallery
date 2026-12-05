import type {ArtworkMeta} from '#src/portfolios/base/Portfolio.ts'

import image from './image.jxl' with {distance: '3', format: 'jxl', maximumLong: '2048'}

export default {
  title: 'The Son of Slop',
  creator: 'René Magooritte',
  description: 'The gallery’s own gentleman, impeccably tailored and forever obscured. Where lesser men hide behind an apple, he hides behind something that drips. Should you spot him resting on a bench, do not stare: he leaves a mess.',
  source: image,
  ratio: '1:1',
} satisfies ArtworkMeta
