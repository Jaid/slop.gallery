import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 6fuARXl9TxSSduW; fixture: knot-material-shaders; result: success.
export default {
  id: 'supercell',
  candidateId: 'claude_opus',
  title: 'Supercell',
  createdAt: 1_798_012_263,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'xhigh',
    },
  },
  displacement: 0.035,
  flavorText: 'Somewhere inside it is always four minutes before the rain. Come closer and count the seconds.',
  placeholder: {
    color: hsl.integer(20, 56, 55),
    shading: 'ghost',
  },
} as const satisfies KnotData
