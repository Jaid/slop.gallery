import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 713clgVWMULVT1a; fixture: knot-material-shaders; result: success.
export default {
  id: 'quetzal',
  candidateId: 'gpt_astra',
  title: 'Quetzal',
  createdAt: 1_798_011_734,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'max',
    },
  },
  displacement: 0.012,
  flavorText: 'The serpent traded its shadow for feathers. Now the forest flashes green wherever it turns in its sleep.',
  placeholder: {
    color: hsl.integer(170, 80, 45),
    shading: 'fabric',
  },
} as const satisfies KnotData
