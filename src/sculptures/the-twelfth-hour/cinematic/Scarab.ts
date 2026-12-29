import {samples} from '../../lib/sections.ts'
import {interpolate} from '../../lib/track.ts'
import Scarab, {collar} from '../Scarab.ts'
import {bump, tau} from '../shapes.ts'
import gorget, {heights, stations} from './gorget.ts'

const {abs, cos, floor, hypot, min, PI, sin} = Math

/** the same beetle with a broad collar, facets in its eyes and the openings it breathes through */
export default class extends Scarab {
  /** Its rows lie where the collar needs them. */
  protected override dome(detail: number) {
    const {rows} = super.dome(detail)
    return detail === 1 ? super.dome(1) : {
      rows: [
        ...rows.filter(([height]) => height < heights[0]),
        ...heights.map(height => [height, ...interpolate(collar, height)]),
        ...rows.filter(([height]) => height > heights.at(-1)!),
      ],
      stations,
    }
  }

  protected override facets(isSimple: boolean, angle: number, fromPole: number) {
    if (isSimple) {
      return 1
    }
    const latitude = 12 * (fromPole - PI / 2)
    const tiles = cos(14 * angle + latitude) * cos(14 * angle - latitude)
    return 1 + 0.029 * tiles * sin(fromPole) ** 2
  }

  protected override gorget(isSimple: boolean, height: number, angle: number) {
    return isSimple ? 0 : gorget(height, angle)
  }

  /** closer around the openings it breathes through */
  protected override parallels(detail: number) {
    const coarse = super.parallels(detail)
    if (detail === 1) {
      return coarse
    }
    return coarse.flatMap(angle => (abs(cos(angle) - 0.173) < 0.22 ? samples(3, i => angle + i / 3 * tau / coarse.length) : angle))
  }

  /** closer on the plates, but not on the short steps between them */
  protected override plates(detail: number, outline: ReadonlyArray<ReadonlyArray<number>>) {
    if (detail === 1) {
      return super.plates(1, outline)
    }
    return super.plates(3 * detail, outline).filter((_, i) => {
      const interval = floor(i / (3 * detail))
      return i % 3 === 0 || interval < outline.length - 1 && outline[interval + 1][0] - outline[interval][0] > 0.057
    })
  }

  /** one behind the raised edge of each of the plates */
  protected override spiracles(isSimple: boolean, height: number, angle: number) {
    if (isSimple || height < 1.542 || height > 2.413) {
      return 0
    }
    const side = cos(angle)
    const across = (side - 0.173) / 0.122
    if (abs(across) > 2.1) {
      return 0
    }
    const distance = min(...[1.589, 1.73, 1.89, 2.067, 2.25].map(seat => abs(height - 0.093 * side - seat)))
    const rim = hypot(across, distance / 0.034)
    return 0.006 * bump((rim - 0.943) / 0.276) - 0.016 * bump(rim / 0.611)
  }
}
