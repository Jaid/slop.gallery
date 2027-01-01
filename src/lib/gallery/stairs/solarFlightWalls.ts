import type StairFlight from './StairFlight.ts'

import {defaultBaseboardHeight} from '../architectureDimensions.ts'

/** The stringers of the solar flight and the flights up from its landing: raking baseboards at the same height over the nosings as those round the landings. Where the flight’s `foot` shows in a doorway, boards finish the ends of the walls there. */
export default function solarFlightWalls(flight: StairFlight, depth: number, foot?: 'doorway') {
  return [-1, 1].map(side => {
    const wall = flight.wall(side, depth)
    return {
      ...wall,
      baseboardHeight: depth + defaultBaseboardHeight,
      cornice: false,
      // Of its two ends, the one the wall falls toward stands at the foot.
      ...foot === 'doorway' ? {endBoards: [wall.slope! > 0, wall.slope! < 0] as const} : {},
    }
  })
}
