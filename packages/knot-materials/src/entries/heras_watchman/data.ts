import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 6fuARXl9TxSSduW; fixture: knot-material-shaders; result: success.
export default {
  id: 'heras_watchman',
  candidateId: 'claude_opus',
  title: 'Hera’s Watchman',
  createdAt: 1_798_012_645,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'xhigh',
    },
  },
  flavorText: 'Hera set the eyes of her murdered watchman into the peacock’s train. They still open for anyone who comes too close.',
  placeholder: {
    color: hsl.integer(145, 76, 42),
    shading: 'fabric',
  },
} as const satisfies KnotData
