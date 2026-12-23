import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: L56REGcMhfAZOrL; fixture: knot-material-shaders; result: success.
export default {
  id: 'polar_fugue',
  candidateId: 'gpt_astra',
  title: 'Polar Fugue',
  createdAt: 1_798_012_449,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'xhigh',
    },
  },
  displacement: 0.062,
  flavorText: 'At the pole a tuning fork rings in the ice. Silver voices take up the note, each curling around the silence of the last.',
  placeholder: {
    color: hsl.integer(245, 62, 62),
    shading: 'metal',
  },
} as const satisfies KnotData
