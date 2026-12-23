import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: L56REGcMhfAZOrL; fixture: knot-material-shaders; result: success.
export default {
  id: 'rush_hour',
  candidateId: 'gpt_astra',
  title: 'Rush Hour',
  createdAt: 1_798_012_648,
  harness: 'Mage',
  author: {
    model: {
      title: 'GPT-6.3 Astra',
      slug: 'openai/gpt-6.3-astra',
      effortLevel: 'xhigh',
    },
  },
  flavorText: 'Across the river of headlights, someone in a high window is watering a plant. It is always just past midnight here.',
  placeholder: {
    color: hsl.integer(330, 72, 45),
    shading: 'glass',
  },
} as const satisfies KnotData
