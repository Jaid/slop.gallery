import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: IrUDI2A0wLZhIPD; fixture: knot-material-shaders; result: success.
export default {
  id: 'argus_vigil',
  candidateId: 'claude_opus',
  title: 'Argus Vigil',
  createdAt: 1_798_012_390,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'high',
    },
  },
  displacement: 0.03,
  flavorText: 'A hundred golden lids, and never all of them asleep. The idol does not follow your steps – it remembers where you will stand.',
  placeholder: {
    color: hsl.integer(72, 62, 54),
    shading: 'metal',
  },
} as const satisfies KnotData
