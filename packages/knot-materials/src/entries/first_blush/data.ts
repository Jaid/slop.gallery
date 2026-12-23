import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: L56REGcMhfAZOrL; fixture: knot-material-shaders; result: success.
export default {
  id: 'first_blush',
  candidateId: 'gpt_astra',
  title: 'First Blush',
  createdAt: 1_798_012_648,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'xhigh',
    },
  },
  displacement: 0.033,
  flavorText: 'One peony dreamed of being a garden. At dawn its petals unfolded into petals, all the way back to the bud.',
  placeholder: {
    color: hsl.integer(5, 62, 66),
    shading: 'fabric',
  },
} as const satisfies KnotData
