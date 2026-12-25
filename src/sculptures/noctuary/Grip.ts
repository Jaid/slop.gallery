import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, curve, v} from '../lib/sections.ts'

const {cos, sin} = Math

/** The feathered legs, and the talons that close around the dial. */
export default class Grip extends CarvedSegment {
  override apply() {
    const {carving} = this.mesh
    for (const sign of [-1, 1]) {
      // height, depth, half-width, how deep its lobes are cut and how far they hang
      const thigh = [[1.94, 0.229, 0], [1.997, 0.227, 0.172], [2.068, 0.195, 0.205], [2.159, 0.153, 0.178], [2.205, 0.135, 0.187, 0.11], [2.225, 0.12, 0.241, 0.11, 0.049], [2.338, 0.086, 0.307, 0.11, 0.049], [2.545, 0.069, 0.362, 0.11, 0.049], [2.713, 0.072, 0.307, 0.11], [2.83, 0.078, 0]]
      carving.loft(detail => curve(thigh, detail).map(([h, z, width, cut, hang]) => circle(width ? 32 * detail : 1, a => {
        const lobe = cos(8 * a)
        const r = width * (1 - cut * lobe)
        return v(sign * (0.312 + r * sin(a)), h + lobe * hang, z + 1.24 * r * cos(a))
      })))
      // Opposed hooks, each with a proud knuckle followed by a tight cut at the nail bed.
      for (const j of [-1, 0, 1, 2]) {
        const rear = j === 2
        const angle = rear ? 0.39 : 0.361 + 0.183 * j
        const sections = [[0.003, 0.927, 0, 0], [0.102, 0.916, 0.092, 0], [0.171, 0.917, 0.103, 0.21], [0.204, 0.907, 0.087, 0.3], [0.242, 0.896, 0.091, 0.54], [0.279, 0.873, 0.088, 0.85], [0.301, 0.832, 0.073, 1.05], [0.306, 0.811, 0.059, 1.28], [0.32, 0.796, 0.063, 1.35], [0.336, 0.738, 0.052, 1.6], [0.33, 0.66, 0.039, 1.88], [0.292, 0.591, 0.023, 2.26], [0.234, 0.557, 0, 2.53]]
        carving.loft(detail => curve(sections, detail).map(([depth, height, radius, turn]) => circle(radius ? 12 * detail : 1, a => {
          const cross = radius * sin(a) * (rear ? 1.29 : 0.885)
          const r = height + radius * cos(a) * cos(turn)
          return v(sign * (r * sin(angle) + cross * cos(angle)), 1.18 + r * cos(angle) - cross * sin(angle), 0.235 + (rear ? -1 : 1) * (depth + radius * cos(a) * sin(turn)))
        })), [5, 9])
      }
    }
  }
}
