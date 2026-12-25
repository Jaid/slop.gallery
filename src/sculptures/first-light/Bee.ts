import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, curve, samples, v} from '../lib/sections.ts'

const {PI, sin, cos} = Math
/** from the tangent plane of the back of the hand */
const at = (x: number, y: number, z: number) => {
  const u = 0.926 * y - 0.377 * x
  return v(0.13 - 0.926 * x - 0.377 * y, 2.405 + u - 0.27 * z, -0.639 - 0.27 * u - z)
}

/** A second visitor to the flower, just below the knuckles. */
export default class Bee extends CarvedSegment {
  override apply() {
    const {carving} = this.mesh
    const thorax = [[-0.408, 0], [-0.363, 0.059], [-0.317, 0.088], [-0.303, 0.072], [-0.283, 0.106], [-0.247, 0.123], [-0.234, 0.101], [-0.213, 0.128], [-0.174, 0.125], [-0.16, 0.098], [-0.146, 0.112], [-0.094, 0.075], [-0.061, 0.107], [0.004, 0.128], [0.076, 0.114], [0.126, 0.063], [0.153, 0.093], [0.214, 0.089], [0.246, 0.058], [0.273, 0]]
    carving.loft(detail => curve(thorax, detail).map(([y, r]) => circle(r ? 20 * detail : 1, a => at(r * sin(a), y, 0.091 + 0.94 * r * cos(a)))), [11, 15])
    for (const sign of [-1, 1]) {
      carving.loft(detail => samples(6 * detail + 1, i => {
        const t = i * PI / (6 * detail)
        return circle(i % (6 * detail) ? 10 * detail : 1, a => at(sign * (0.069 + 0.048 * cos(a) * sin(t)), 0.194 - 0.059 * cos(t), 0.124 + 0.046 * sin(a) * sin(t)))
      }))
      // Two pairs of swept wings; pleats like the leaves below, on a much smaller scale.
      for (const hind of [false, true]) {
        carving.loft(detail => samples(9 * detail + 1, i => {
          const t = i / (9 * detail)
          const width = (hind ? 0.073 : 0.107) * sin(PI * t ** 1.53) ** 0.489
          return circle(i % (9 * detail) ? 16 * detail : 1, a => {
            const cross = width * sin(a)
            const lift = t * (hind ? 0.124 : 0.24) + 0.14 + width * cos(a) * (0.244 + 0.061 * cos(6 * a))
            return at(sign * (0.053 + t * (hind ? 0.283 : 0.419) + cross * (hind ? 0.819 : 0.31)), 0.028 - t * (hind ? 0.261 : 0.096) + cross, lift)
          })
        }))
      }
      for (const i of [-1, 0, 1]) {
        const dy = 0.104 * i
        const leg = [[0.043, 0.097, 0], [0.151, 0.113, 0.028], [0.184, 0.084, 0.031], [0.202, 0.032, 0.022], [0.251, -0.068, 0]]
        carving.loft(detail => curve(leg, detail).map(([x, h, r]) => circle(r ? 8 * detail : 1, a => at(sign * (x - 0.04 * i * i + r * cos(a)), 0.011 + dy * (0.63 + 4 * x) + r * sin(a), h + r * cos(a)))))
      }
      const antenna = [[0.043, 0.212, 0.104, 0], [0.052, 0.264, 0.161, 0.016], [0.082, 0.323, 0.199, 0.012], [0.125, 0.359, 0.208, 0.02], [0.145, 0.379, 0.211, 0]]
      carving.loft(detail => curve(antenna, detail).map(([x, y, z, r]) => circle(r ? 8 * detail : 1, a => at(sign * (x + r * cos(a)), y, z + r * sin(a)))))
    }
  }
}
