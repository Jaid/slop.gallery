import {smoothstep} from 'math'

import {circle, samples} from '../../lib/sections.ts'
import Bust from '../Bust.ts'

/** A single, unbroken meander incised into the plinth. The path returns to itself like the seasons. */
export default class extends Bust {
  protected override band(detail: number, bottom: number, top: number, radius: number) {
    if (detail === 1) {
      return super.band(detail, bottom, top, radius)
    }
    const line = [[0, 0], [9, 0], [9, 6], [6, 6], [6, 3], [3, 3], [3, 9], [12, 9], [12, 0]]
    // Two samples to a unit. The nearest point might be on the vertical stroke of the previous repeat.
    return samples(27, j => {
      const y = j / 2 - 2
      return circle(80 * 24, (a, i) => {
        const x = i % 24 / 2
        let distance = Math.hypot(x, Math.max(-y, y - 9, 0))
        for (let k = 1; k < line.length; k++) {
          const [u, v] = line[k - 1]
          const [s, t] = line[k]
          const dx = Math.max(0, Math.min(u, s) - x, x - Math.max(u, s))
          const dy = Math.max(0, Math.min(v, t) - y, y - Math.max(v, t))
          distance = Math.min(distance, Math.hypot(dx, dy))
        }
        const cut = 0.006 * (1 - smoothstep(0.2, 1, distance))
        return this.footPoint(radius - cut, a, bottom + j / 26 * (top - bottom))
      })
    })
  }
}
