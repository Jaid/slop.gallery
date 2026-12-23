import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: IrUDI2A0wLZhIPD; fixture: knot-material-shaders; result: success.
export default {
  id: 'baikal_breath',
  candidateId: 'claude_opus',
  title: 'Baikal Breath',
  createdAt: 1_798_012_284,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'high',
    },
  },
  flavorText: 'The lake exhaled in autumn and winter kept every word. Come closer – the ice sings where it is about to answer.',
  placeholder: {
    color: hsl.integer(222, 62, 40),
    shading: 'glass',
  },
} as const satisfies KnotData
