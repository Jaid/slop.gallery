import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: IrUDI2A0wLZhIPD; fixture: knot-material-shaders; result: success.
export default {
  id: 'ten_thousand_stitches',
  candidateId: 'claude_opus',
  title: 'Ten Thousand Stitches',
  createdAt: 1_798_012_284,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'high',
    },
  },
  flavorText: 'She sewed one stitch for every day she waited. The peonies kept opening long after the thread ran out.',
  placeholder: {
    color: hsl.integer(12, 66, 60),
    shading: 'fabric',
  },
} as const satisfies KnotData
