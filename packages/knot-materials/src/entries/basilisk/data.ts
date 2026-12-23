import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 8t0ItVAwhZcdxjk; fixture: knot-material-shaders; result: success.
export default {
  id: 'basilisk',
  candidateId: 'gpt_astra',
  title: 'Basilisk',
  createdAt: 1_798_006_745,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'high',
    },
  },
  displacement: 0.034,
  flavorText: 'The museum lights go out at six. One by one, the amber eyes open wider. By midnight they can see the heat in a footprint.',
  placeholder: {
    color: hsl.integer(193, 75, 46),
    shading: 'smooth',
  },
} as const satisfies KnotData
