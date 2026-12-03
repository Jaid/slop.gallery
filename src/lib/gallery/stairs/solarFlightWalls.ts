import type StairFlight from './StairFlight.ts'

import {defaultBaseboardHeight} from '../architectureDimensions.ts'

/** The stringers of the two flights out of the solar hall: raking baseboards at the same height over the nosings as those round the landings. */
export default function solarFlightWalls(flight: StairFlight, depth: number) {
  return [-1, 1].map(side => ({
    ...flight.wall(side, depth),
    baseboardHeight: depth + defaultBaseboardHeight,
    cornice: false,
  }))
}
