import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 6fuARXl9TxSSduW; fixture: knot-material-shaders; result: success.
export default {
  id: 'evensong',
  candidateId: 'claude_opus',
  title: 'Evensong',
  createdAt: 1_798_012_645,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'xhigh',
    },
  },
  flavorText: 'The sun has set outside, but the rose windows are still holding every color it ever gave them.',
  placeholder: {
    color: hsl.integer(15, 76, 46),
    shading: 'glass',
  },
} as const satisfies KnotData
