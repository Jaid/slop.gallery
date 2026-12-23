import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: L56REGcMhfAZOrL; fixture: knot-material-shaders; result: success.
export default {
  id: 'gilt_current',
  candidateId: 'gpt_astra',
  title: 'Gilt Current',
  createdAt: 1_798_012_618,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'xhigh',
    },
  },
  flavorText: 'Every spring the carp return to the lacquer bowl. The goldsmith has left them a river wide enough to turn in.',
  placeholder: {
    color: hsl.integer(32, 90, 46),
    shading: 'smooth',
  },
} as const satisfies KnotData
