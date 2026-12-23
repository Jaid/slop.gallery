import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: L56REGcMhfAZOrL; fixture: knot-material-shaders; result: success.
export default {
  id: 'sidereal_tide',
  candidateId: 'gpt_astra',
  title: 'Sidereal Tide',
  createdAt: 1_798_012_582,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'xhigh',
    },
  },
  flavorText: 'In this tide pool a thousand suns are born each second. Put your ear to the glass and listen for the oldest wave.',
  placeholder: {
    color: hsl.integer(275, 80, 36),
    shading: 'glass',
  },
} as const satisfies KnotData
