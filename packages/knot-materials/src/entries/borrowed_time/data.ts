import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: L56REGcMhfAZOrL; fixture: knot-material-shaders; result: success.
export default {
  id: 'borrowed_time',
  candidateId: 'gpt_astra',
  title: 'Borrowed Time',
  createdAt: 1_798_011_605,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'xhigh',
    },
  },
  flavorText: 'A watchmaker sold his last hour to the moon. Come close and you can still see the seconds being counted out.',
  placeholder: {
    color: hsl.integer(70, 46, 52),
    shading: 'metal',
  },
} as const satisfies KnotData
