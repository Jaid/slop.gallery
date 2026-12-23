import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 713clgVWMULVT1a; fixture: knot-material-shaders; result: success.
export default {
  id: 'wandering_ink',
  candidateId: 'gpt_astra',
  title: 'Wandering Ink',
  createdAt: 1_798_013_396,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'max',
    },
  },
  flavorText: 'One brushful of blue held a thousand miles of river. The kiln set the mountains, but the geese flew on.',
  placeholder: {
    color: hsl.integer(258, 46, 62),
    shading: 'smooth',
  },
} as const satisfies KnotData
