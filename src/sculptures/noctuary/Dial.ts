import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, curve, samples, v} from '../lib/sections.ts'

const {cos, sin} = Math

/** An annular perch with a suspended compass rose. The section includes a recessed chapter ring, two reeds and a bead on the inside. */
export default class Dial extends CarvedSegment {
  override apply() {
    const {carving} = this.mesh
    const y = 1.18
    const z = 0.235
    const molding = [[0.878, 0.19], [0.87, 0.227], [0.844, 0.247], [0.822, 0.247], [0.807, 0.228], [0.805, 0.216], [0.694, 0.216], [0.681, 0.238], [0.653, 0.246], [0.632, 0.234], [0.617, 0.202], [0.59, 0.19], [0.579, 0.158]]
    const profile = [...molding, ...molding.toReversed().map(([r, d]) => [r, -d])]
    carving.loft(detail => {
      const section = curve(profile, detail, {closed: true})
      return circle(72 * detail, a => section.map(([r, d]) => v(r * sin(a), y + r * cos(a), z + d)))
    }, samples(23, i => 3 * (i + 1)), true)
    for (const sign of [-1, 1]) {
      for (const a of circle(12, t => t)) {
        const at = (u: number, r: number, h: number) => v(r * sin(a) + u * cos(a), y + r * cos(a) - u * sin(a), z + sign * h)
        const point = (r: number, t: number) => at(0, r, t)
        carving.loft(() => [[point(0.75, 0.18)], [point(0.687, 0.22), at(0.043, 0.749, 0.218), point(0.813, 0.22), at(-0.043, 0.749, 0.218)], [point(0.75, 0.274)]], [], false, 20)
      }
    }
    // How far every nth of the points and of the notches between them reaches and how high its ridge stands.
    const rays = [[16, 0.669, 0.148], [8, 0.515, 0.148], [4, 0.395, 0.148], [2, 0.21, 0.046], [1, 0.296, 0.082]]
    // Each ray is a hollow-ground blade with two opposing arrises, flat facets that need no more detail. Only north and south reach the rim.
    const rose = circle(32, (a, i) => {
      const [, length, ridge] = rays.find(([every]) => i % every === 0)!
      const section = [[0.091, 0.062], [0.117, 0.116], [0.143, 0.127], [0.165, ridge], [length, 0.021]]
      const path = [...section, ...section.toReversed().map(([r, h]) => [r, -h])]
      return path.map(([r, h]) => v(r * sin(a), y + r * cos(a), z + h))
    })
    carving.loft(() => rose, samples(8, i => i * 4 + 2), true)
    // A spreading foot, cut into sixteen fans that narrow toward the neck.
    const foot = [[0, 0], [0, 1.01], [0.023, 1.05], [0.078, 1.05], [0.098, 1.027], [0.102, 0.962], [0.128, 0.928], [0.156, 0.928], [0.166, 0.897], [0.207, 0.771, 0.052], [0.325, 0.576, 0.075], [0.456, 0.446, 0.047], [0.522, 0.374], [0.529, 0]]
    carving.foot(detail => curve(foot, detail).map(([h, r, flute]) => circle(r ? 64 * detail : 1, a => {
      const radius = r - flute * (0.5 + 0.5 * cos(16 * a)) ** 2
      return v(radius * sin(a), h, (0.79 * radius + 0.04) * cos(a) + z * h)
    })), [7, 10])
  }
}
