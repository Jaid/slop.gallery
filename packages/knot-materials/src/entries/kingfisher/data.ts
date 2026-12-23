import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: L56REGcMhfAZOrL; fixture: knot-material-shaders; result: success.
export default {
  id: 'kingfisher',
  candidateId: 'gpt_astra',
  title: 'Kingfisher',
  createdAt: 1_798_012_648,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'xhigh',
    },
  },
  displacement: 0.021,
  flavorText: 'The dyer kept the flash of blue above the river. The weaver taught it how to fly without leaving the loom.',
  placeholder: {
    color: hsl.integer(205, 76, 42),
    shading: 'fabric',
  },
} as const satisfies KnotData
