import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 8t0ItVAwhZcdxjk; fixture: knot-material-shaders; result: success.
export default {
  id: 'river_kiln',
  candidateId: 'gpt_astra',
  title: 'River Kiln',
  createdAt: 1_798_006_745,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'high',
    },
  },
  flavorText: 'Grandmother mended the bowl with gold. The next morning the carp were on the other side of the crack.',
  placeholder: {
    color: hsl.integer(95, 10, 85),
    shading: 'smooth',
  },
} as const satisfies KnotData
