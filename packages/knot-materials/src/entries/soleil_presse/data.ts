import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: L56REGcMhfAZOrL; fixture: knot-material-shaders; result: success.
export default {
  id: 'soleil_presse',
  candidateId: 'gpt_astra',
  title: 'Soleil Pressé',
  createdAt: 1_798_012_648,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'xhigh',
    },
  },
  flavorText: 'The long afternoon was squeezed into a glass. A few bright minutes still escape as bubbles.',
  placeholder: {
    color: hsl.integer(75, 86, 60),
    shading: 'liquid',
  },
} as const satisfies KnotData
