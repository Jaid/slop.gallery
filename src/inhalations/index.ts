import type Inhalation from './base/Inhalation.ts'
import type {InhalationId} from './choice.ts'

import Andromeda from './Andromeda.ts'
import Astrolabe from './Astrolabe.ts'
import Attractor from './Attractor.ts'
import Fission from './Fission.ts'
import Roche from './Roche.ts'
import Rupture from './Rupture.ts'
import Slipstream from './Slipstream.ts'
import Starfall from './Starfall.ts'
import Stormcall from './Stormcall.ts'
import Wellspring from './Wellspring.ts'

/** Constructors only: a portal instantiates and warms just the inhalation its environment picked. */
export const inhalations = {
  wellspring: Wellspring,
  astrolabe: Astrolabe,
  starfall: Starfall,
  stormcall: Stormcall,
  slipstream: Slipstream,
  rupture: Rupture,
  attractor: Attractor,
  andromeda: Andromeda,
  roche: Roche,
  fission: Fission,
} satisfies Record<InhalationId, new () => Inhalation>

export {type default as Inhalation} from './base/Inhalation.ts'
