import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 713clgVWMULVT1a; fixture: knot-material-shaders; result: success.
export default {
  id: 'island_universes',
  candidateId: 'gpt_astra',
  title: 'Island Universes',
  createdAt: 1_798_012_546,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'max',
    },
  },
  flavorText: 'Between one footstep and the next, a whole sky turns in the black glass. Lean in. There are smaller skies behind it.',
  placeholder: {
    color: hsl.integer(308, 76, 38),
    shading: 'glass',
  },
} as const satisfies KnotData
