import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 6fuARXl9TxSSduW; fixture: knot-material-shaders; result: success.
export default {
  id: 'never_once_late',
  candidateId: 'claude_opus',
  title: 'Never Once Late',
  createdAt: 1_798_012_062,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'xhigh',
    },
  },
  flavorText: 'It measures nothing you would recognize. But it has never once been late, and it slows its breath when you lean in.',
  placeholder: {
    color: hsl.integer(82, 70, 55),
    shading: 'metal',
  },
} as const satisfies KnotData
