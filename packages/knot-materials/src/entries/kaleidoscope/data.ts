import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: IrUDI2A0wLZhIPD; fixture: knot-material-shaders; result: success.
export default {
  id: 'kaleidoscope',
  candidateId: 'claude_opus',
  title: 'Kaleidoscope',
  createdAt: 1_798_012_141,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'high',
    },
  },
  flavorText: 'It is the proper word for a gathering of butterflies. They have no blue in them at all – only the angle from which you love them.',
  placeholder: {
    color: hsl.integer(262, 82, 45),
    shading: 'smooth',
  },
} as const satisfies KnotData
