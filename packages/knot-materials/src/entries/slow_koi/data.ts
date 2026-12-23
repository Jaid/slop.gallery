import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 6fuARXl9TxSSduW; fixture: knot-material-shaders; result: success.
export default {
  id: 'slow_koi',
  candidateId: 'claude_opus',
  title: 'Slow Koi',
  createdAt: 1_798_012_645,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'xhigh',
    },
  },
  flavorText: 'This river has no source and no sea. The koi stopped looking for either a few hundred years ago, and now they come up to look at you.',
  placeholder: {
    color: hsl.integer(160, 66, 26),
    shading: 'liquid',
  },
} as const satisfies KnotData
