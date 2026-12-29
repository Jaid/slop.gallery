import type Inhalation from './base/Inhalation.ts'
import type {InhalationId} from './choice.ts'

import Alveoli from './Alveoli.ts'
import Andromeda from './Andromeda.ts'
import Astrolabe from './Astrolabe.ts'
import Attractor from './Attractor.ts'
import Cassini from './Cassini.ts'
import Shatter from './Shatter.ts'
import Starfall from './Starfall.ts'
import Stormcall from './Stormcall.ts'
import Twister from './Twister.ts'
import Wellspring from './Wellspring.ts'

/** Constructors only: a portal instantiates and warms just the inhalation its environment picked. */
export const inhalations = {
  wellspring: Wellspring,
  astrolabe: Astrolabe,
  starfall: Starfall,
  stormcall: Stormcall,
  twister: Twister,
  shatter: Shatter,
  attractor: Attractor,
  andromeda: Andromeda,
  cassini: Cassini,
  alveoli: Alveoli,
} satisfies Record<InhalationId, new () => Inhalation>

export {type default as Inhalation} from './base/Inhalation.ts'
