import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: IrUDI2A0wLZhIPD; fixture: knot-material-shaders; result: success.
export default {
  id: 'paper_forest',
  candidateId: 'claude_opus',
  title: 'Paper Forest',
  createdAt: 1_798_012_390,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'high',
    },
  },
  flavorText: 'Someone cut a whole winter out of paper and left a candle burning behind it. The deer have heard you. Hold still.',
  placeholder: {
    color: hsl.integer(215, 72, 38),
    shading: 'smooth',
  },
} as const satisfies KnotData
