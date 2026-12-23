import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 713clgVWMULVT1a; fixture: knot-material-shaders; result: success.
export default {
  id: 'vesperglass',
  candidateId: 'gpt_astra',
  title: 'Vesperglass',
  createdAt: 1_798_012_827,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'max',
    },
  },
  flavorText: 'The last hours of daylight are kept here, each in its own little chapel of garnet and blue.',
  placeholder: {
    color: hsl.integer(268, 90, 42),
    shading: 'glass',
  },
} as const satisfies KnotData
