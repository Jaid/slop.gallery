import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 713clgVWMULVT1a; fixture: knot-material-shaders; result: success.
export default {
  id: 'argus',
  candidateId: 'gpt_astra',
  title: 'Argus',
  createdAt: 1_798_013_138,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'max',
    },
  },
  displacement: 0.022,
  flavorText: 'The watchmen take turns dreaming. When you come close, even the ones asleep know where you stand.',
  placeholder: {
    color: hsl.integer(28, 90, 48),
    shading: 'smooth',
  },
} as const satisfies KnotData
