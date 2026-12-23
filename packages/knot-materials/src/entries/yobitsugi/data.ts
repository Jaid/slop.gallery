import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: IrUDI2A0wLZhIPD; fixture: knot-material-shaders; result: success.
export default {
  id: 'yobitsugi',
  candidateId: 'claude_opus',
  title: 'Yobitsugi',
  createdAt: 1_798_012_390,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'high',
    },
  },
  flavorText: 'Six broken vessels, six forgotten hands, one seam of gold. What was mended with strangers holds better than what never fell.',
  placeholder: {
    color: hsl.integer(78, 58, 72),
    shading: 'smooth',
  },
} as const satisfies KnotData
