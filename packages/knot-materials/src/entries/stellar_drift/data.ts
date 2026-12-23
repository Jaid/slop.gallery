import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 8t0ItVAwhZcdxjk; fixture: knot-material-shaders; result: success.
export default {
  id: 'stellar_drift',
  candidateId: 'gpt_astra',
  title: 'Stellar Drift',
  createdAt: 1_798_006_745,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'high',
    },
  },
  flavorText: 'In a drop of black glass, a nursery of suns. The light that reaches your hand has traveled farther than the hand can move.',
  placeholder: {
    color: hsl.integer(270, 60, 20),
    shading: 'glass',
  },
} as const satisfies KnotData
