import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 713clgVWMULVT1a; fixture: knot-material-shaders; result: success.
export default {
  id: 'ion_shepherd',
  candidateId: 'gpt_astra',
  title: 'Ion Shepherd',
  createdAt: 1_798_013_444,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'max',
    },
  },
  flavorText: 'Deep in the white ribs of the ship, a captive tide of ions goes on rehearsing the jump to light.',
  placeholder: {
    color: hsl.integer(230, 56, 62),
    shading: 'metal',
  },
} as const satisfies KnotData
