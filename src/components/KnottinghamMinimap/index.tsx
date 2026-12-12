import type {MinimapProps} from '#src/worlds/base/World.ts'

import Branch from 'branch-component'

import KnotStudyMap from '#component/KnotStudyMap'

/** The exhibition hall with its Knots and the player in it, on the map’s base floor only, as Knottingham has a single floor. */
export default function KnottinghamMinimap({floor, pose}: Pick<MinimapProps, 'floor' | 'pose'>) {
  return <Branch if={floor === 'base'}><KnotStudyMap compact pose={pose} /></Branch>
}
