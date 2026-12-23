import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 713clgVWMULVT1a; fixture: knot-material-shaders; result: success.
export default {
  id: 'mantle_choir',
  candidateId: 'gpt_astra',
  title: 'Mantle Choir',
  createdAt: 1_798_012_681,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'max',
    },
  },
  displacement: 0.014,
  flavorText: 'Basalt rafts part on a rising chord of heat. What sounds like silence up here is a roar beneath the crust.',
  placeholder: {
    color: hsl.integer(42, 95, 56),
    shading: 'stone',
  },
} as const satisfies KnotData
