import type Inhalation from './base/Inhalation.ts'
import type {InhalationId} from './choice.ts'

import Astrolabe from './Astrolabe.ts'
import Collider from './Collider.ts'
import Rupture from './Rupture.ts'
import Seraph from './Seraph.ts'
import Slipstream from './Slipstream.ts'
import Starfall from './Starfall.ts'
import Stormcall from './Stormcall.ts'
import Tesseract from './Tesseract.ts'
import Wellspring from './Wellspring.ts'

/** Constructors only: a portal instantiates and warms just the inhalation its environment picked. */
export const inhalations = {
  wellspring: Wellspring,
  astrolabe: Astrolabe,
  starfall: Starfall,
  stormcall: Stormcall,
  slipstream: Slipstream,
  tesseract: Tesseract,
  seraph: Seraph,
  collider: Collider,
  rupture: Rupture,
} satisfies Record<InhalationId, new () => Inhalation>

export {type default as Inhalation} from './base/Inhalation.ts'
