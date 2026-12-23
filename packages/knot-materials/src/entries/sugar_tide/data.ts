import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 713clgVWMULVT1a; fixture: knot-material-shaders; result: success.
export default {
  id: 'sugar_tide',
  candidateId: 'gpt_astra',
  title: 'Sugar Tide',
  createdAt: 1_798_013_552,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'max',
    },
  },
  displacement: 0.014,
  flavorText: 'A confectioner pulled the evening sky into ribbons. The first drops of summer rain are still rolling down the sugar.',
  placeholder: {
    color: hsl.integer(355, 62, 74),
    shading: 'smooth',
  },
} as const satisfies KnotData
