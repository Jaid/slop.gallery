import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: IrUDI2A0wLZhIPD; fixture: knot-material-shaders; result: success.
export default {
  id: 'koi_nocturne',
  candidateId: 'claude_opus',
  title: 'Koi Nocturne',
  createdAt: 1_798_012_390,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'high',
    },
  },
  flavorText: 'The pond has no shore and the koi have stopped looking for one. Bend down, and they will rise to ask what you are hungry for.',
  placeholder: {
    color: hsl.integer(195, 62, 20),
    shading: 'liquid',
  },
} as const satisfies KnotData
