import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, curve, samples, v} from '../lib/sections.ts'

const {PI, sin, cos, sqrt} = Math

/** Alternating rows of scallops on a single barrel. Slip each lip out over a narrower throat. */
export default class Breast extends CarvedSegment {
  override apply() {
    const {carving} = this.mesh
    const pattern = [[0, 0.045], [0.18, 0.072], [0.5, 0.044], [0.89, 0.006]]
    /** height, radius and depth of the barrel’s axis from its bottom to its top, at one angle around it */
    const meridian = (a: number, detail: number) => {
      const rows = samples(6, i => pattern.map(([t, relief]) => {
        const scallop = cos(10 * a + i * PI)
        const h = 2.329 + (i + t) * 0.204 - scallop * 0.071 * (1 - 2 * t) - 0.04 * cos(a)
        return [h, sqrt(1 - ((h - 3.04) / 0.947) ** 2) * (0.734 + relief * (1 + scallop * 0.86)), 0.061 + 0.3 * (h - 3)]
      })).flat()
      // Without corners, or they would come and go along the lips.
      return curve([[2.136, 0, -0.162], ...rows, [3.791, 0, 0.27]], detail, {crease: 180})
    }
    carving.loft(detail => {
      const meridians = circle(80 * detail, a => meridian(a, detail))
      return meridians[0].map(([, width], i) => circle(width ? meridians.length : 1, (a, k) => {
        const [h, r, z] = meridians[k][i]
        return v(r * sin(a), h, z + r * cos(a))
      }))
    })
    // Match the mean relief rather than wrapping only the crests of the six rows.
    const hull = carving.hulls.at(-1)!
    hull.points = hull.points.map(p => v(p.x * 0.95, p.y, p.z * 0.95))
  }
}
