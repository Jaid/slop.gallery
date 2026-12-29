import type Sculpture from './base/Sculpture.ts'

import BlockSculpture from './block/BlockSculpture.ts'
import HalfTheYearSculpture from './half-the-year/HalfTheYearSculpture.ts'
import LastWatchSculpture from './last-watch/LastWatchSculpture.ts'
import TheTwelfthHourSculpture from './the-twelfth-hour/TheTwelfthHourSculpture.ts'
import ThousandthSculpture from './thousandth/ThousandthSculpture.ts'
import UpwellingSculpture from './upwelling/UpwellingSculpture.ts'

/** The first entry is the default seed’s sculpture. Append new entries rather than reordering existing ones. */
export const sculptures = {
  block: BlockSculpture,
  upwelling: UpwellingSculpture,
  'last-watch': LastWatchSculpture,
  'half-the-year': HalfTheYearSculpture,
  thousandth: ThousandthSculpture,
  'the-twelfth-hour': TheTwelfthHourSculpture,
} as const

export type SculptureId = keyof typeof sculptures

export function createSculpture(id: SculptureId): Sculpture {
  const SculptureClass = sculptures[id]
  return new SculptureClass
}

export type {default as Sculpture, SculptureModel, SculptureModelProps} from './base/Sculpture.ts'
