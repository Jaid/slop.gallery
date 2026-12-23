import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 6fuARXl9TxSSduW; fixture: knot-material-shaders; result: success.
export default {
  id: 'paper_abyss',
  candidateId: 'claude_opus',
  title: 'Paper Abyss',
  createdAt: 1_798_012_519,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'xhigh',
    },
  },
  flavorText: 'She cut through one sheet, then the one beneath it, then the next, and kept cutting until there was light.',
  placeholder: {
    color: hsl.integer(25, 85, 62),
    shading: 'smooth',
  },
} as const satisfies KnotData
