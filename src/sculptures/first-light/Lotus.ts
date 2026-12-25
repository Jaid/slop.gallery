import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, curve, samples, v} from '../lib/sections.ts'

const {PI, sin, cos} = Math
const tau = 2 * PI
export const heart = v(-0.334, 3.917, 0.174)
const axis = v(-0.11, 0.417, 0.906).normalize()
const right = v(axis.y, -axis.x, 0).normalize()
const up = v(0, 0, 0).crossVectors(axis, right)
const blossom = (x: number, y: number, z: number) => v(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(axis, z).add(heart)
const ray = (a: number, r: number, h: number, offset = 0) => blossom(r * cos(a) - offset * sin(a), r * sin(a) + offset * cos(a), h)

export default class Lotus extends CarvedSegment {
  override apply() {
    const {carving} = this.mesh
    // Three alternating ranks. Petals are cupped across the blade, with a folded keel underneath and a reverse curl just before the point.
    for (const [rank, [n, reach, height, breadth, phase]] of [[7, 1.085, 0.467, 0.371, 0.138], [6, 0.902, 0.777, 0.34, 0.671], [5, 0.591, 0.941, 0.281, 1.276]].entries()) {
      for (let j = 0; j < n; j++) {
        const a = j * tau / n + phase
        const length = reach * (1 + sin(3 * a) * 0.054)
        const tip = height + 0.091 * cos(4 * a + rank)
        carving.loft(detail => samples(16 * detail + 1, i => {
          const t = i / (16 * detail)
          const width = breadth * sin(PI * t ** 1.234) ** 0.749
          const depth = 0.089 * sin(PI * t) ** 0.519 * (1.24 - 0.66 * t)
          const dir = a + 0.196 * t - 0.145 * sin(PI * t)
          const angle = 0.095 + 0.438 * rank + 0.738 * sin(PI * t * 0.92) - 0.253 * cos(2 * PI * t)
          const mid = 0.081 + length * (t + 0.053 * sin(t * PI * 2))
          const lift = tip * (t - sin(2 * PI * t) * 0.116) - (0.193 - 0.05 * rank) * sin(t * PI) + 0.087 * rank * (1 - t)
          if (t === 0 || t === 1) {
            return [ray(dir, mid, lift)]
          }
          return circle(24 * detail, b => {
            const x = sin(b)
            const y = cos(b)
            const vein = 0.176 * cos(8 * b) + 0.167 * y ** 12
            const curl = width * (0.453 * x * x + 0.138 * x * sin(5 * t + a))
            const bulge = curl + depth * y * (0.886 + vein)
            return ray(dir, mid - bulge * sin(angle), lift + bulge * cos(angle), width * x)
          })
        }), [4, 8, 12])
      }
    }
    // A seed vessel with a ring of raised eyes.
    const pod = [[-0.218, 0], [-0.154, 0.162], [-0.054, 0.258], [0.061, 0.337], [0.151, 0.316], [0.314, 0.203], [0.546, 0.193], [0.682, 0.24], [0.743, 0.24], [0.788, 0.218], [0.809, 0.192], [0.785, 0.146], [0.818, 0.079], [0.773, 0]]
    carving.loft(detail => curve(pod, detail).map(([h, r]) => circle(r ? 40 * detail : 1, a => ray(a, r * (1 + 0.043 * sin(a * 8)), h))), [5])
    for (let j = 0; j <= 8; j++) {
      const a = j * PI / 4
      carving.loft(detail => samples(6 * detail + 1, i => {
        const t = i * PI / (6 * detail)
        return circle(i % (6 * detail) ? 10 * detail : 1, b => ray(a, (j ? 0.142 : 0) + 0.052 * sin(t) * cos(b), 0.791 - 0.068 * cos(t), 0.052 * sin(t) * sin(b)))
      }))
    }
    for (let j = 0; j < 17; j++) {
      const a = j * tau / 17
      const stalk = [[0.135, 0.202, 0], [0.276, 0.271, 0.044], [0.444, 0.331, 0.035], [0.57, 0.356, 0.031], [0.633, 0.354, 0.047], [0.686, 0.348, 0.059], [0.749, 0.327, 0.046], [0.781, 0.305, 0]]
      carving.loft(detail => curve(stalk, detail).map(([h, r, width]) => circle(width ? 10 * detail : 1, t => ray(a + 0.229 * h, r + width * cos(t), h * (1 + 0.073 * cos(7 * a)), width * sin(t)))))
    }
  }
}
