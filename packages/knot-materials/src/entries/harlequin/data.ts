import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 6fuARXl9TxSSduW; fixture: knot-material-shaders; result: success.
export default {
  id: 'harlequin',
  candidateId: 'claude_opus',
  title: 'Harlequin',
  createdAt: 1_798_012_772,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'xhigh',
    },
  },
  flavorText: 'Rain slept in the dark rock for a hundred million years. Turn around it slowly, it is dreaming in red.',
  placeholder: {
    color: hsl.integer(18, 72, 45),
    shading: 'glass',
  },
} as const satisfies KnotData
