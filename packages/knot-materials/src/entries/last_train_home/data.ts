import type {KnotData} from '../../types.ts'

import hsl from 'okhsl'

// Mage run: 6fuARXl9TxSSduW; fixture: knot-material-shaders; result: success.
export default {
  id: 'last_train_home',
  candidateId: 'claude_opus',
  title: 'Last Train Home',
  createdAt: 1_798_012_645,
  harness: 'Mage',
  author: {
    model: {
      title: 'Claude Opus 5.6',
      slug: 'anthropic/claude-opus-5.6',
      effortLevel: 'xhigh',
    },
  },
  flavorText: 'The city leaves its lights on for whoever is still awake behind the glass. Lean in, someone has been drawing in the fog.',
  placeholder: {
    color: hsl.integer(295, 76, 38),
    shading: 'glass',
  },
} as const satisfies KnotData
