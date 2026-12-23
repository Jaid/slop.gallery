import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: IrUDI2A0wLZhIPD; fixture: knot-material-shaders; result: success.
export default {
  id: 'sleepless_meridian',
  candidateId: 'claude_opus',
  title: 'Sleepless Meridian',
  createdAt: 1_798_012_466,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'high',
    },
  },
  flavorText: 'A city with no edge and no morning. Somewhere below, one window is still lit because someone is expecting you.',
  placeholder: {
    color: hsl.integer(10, 62, 22),
    shading: 'smooth',
  },
} as const satisfies KnotData
