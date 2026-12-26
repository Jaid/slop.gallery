import type Sculpture from './base/Sculpture.ts'

import AntiphonSculpture from './antiphon/AntiphonSculpture.ts'
import BlockSculpture from './block/BlockSculpture.ts'
import FirstLightSculpture from './first-light/FirstLightSculpture.ts'
import HalfTheYearSculpture from './half-the-year/HalfTheYearSculpture.ts'
import LastWatchSculpture from './last-watch/LastWatchSculpture.ts'
import NoctuarySculpture from './noctuary/NoctuarySculpture.ts'
import SoundingsSculpture from './soundings/SoundingsSculpture.ts'
import TideLedgerSculpture from './tide-ledger/TideLedgerSculpture.ts'
import UpwellingSculpture from './upwelling/UpwellingSculpture.ts'

/** The first entry is the default seed’s sculpture. Append new entries rather than reordering existing ones. */
export const sculptures = {
  block: BlockSculpture,
  antiphon: AntiphonSculpture,
  soundings: SoundingsSculpture,
  'tide-ledger': TideLedgerSculpture,
  noctuary: NoctuarySculpture,
  'first-light': FirstLightSculpture,
  upwelling: UpwellingSculpture,
  'last-watch': LastWatchSculpture,
  'half-the-year': HalfTheYearSculpture,
} as const

export type SculptureId = keyof typeof sculptures

export function createSculpture(id: SculptureId): Sculpture {
  const SculptureClass = sculptures[id]
  return new SculptureClass
}

export type {default as Sculpture, SculptureModel, SculptureModelProps} from './base/Sculpture.ts'
