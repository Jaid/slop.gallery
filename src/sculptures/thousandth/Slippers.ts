import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, curve, samples, v} from '../lib/sections.ts'
import shell from '../lib/shell.ts'
import {interpolate} from '../lib/track.ts'
import {byBed, rug} from './places.ts'

const {cos, PI, sin} = Math
/** From heel to toe: half the breadth of the sole and how far its middle bends to the inside. */
const sole = [[0, 0.006, 0], [0.03, 0.034, 0], [0.12, 0.046, 0.001], [0.3, 0.046, 0.004], [0.5, 0.049, 0.007], [0.7, 0.058, 0.006], [0.84, 0.056, 0.002], [0.95, 0.036, -0.003], [1, 0.006, -0.005]]
const long = 0.25

/** A child’s slippers, side by side, as she left them. */
export default class Slippers extends CarvedSegment {
  override apply() {
    this.slipper(-0.7, 0.8, 0.14, 1)
    this.slipper(-0.55, 0.85, -0.22, -1)
  }

  private slipper(x: number, z: number, turn: number, inside: -1 | 1) {
    const {carving} = this.mesh
    const place = (across: number, y: number, along: number) => {
      const spot = v(across, y, along - long / 2).applyAxisAngle(v(0, 1, 0), turn)
      // Their soles sink into the braids.
      return byBed(x + spot.x, rug.groove - 0.0005 + y, z + spot.z)
    }
    const edge = (angle: number, inset: number) => {
      const t = (1 - cos(angle)) / 2
      const [half, bend] = interpolate(sole, t)
      return [inside * bend + Math.sign(sin(angle)) * Math.max(0, half - inset) * Math.min(1, Math.abs(sin(angle)) * 6), t * long] as const
    }
    carving.unite(() => {
      const profile = [[0, 0.001], [0.022, 0], [0.028, 0.004]]
      carving.loft(detail => [[place(0, 0, long / 2)], ...curve(profile, detail).map(([y, inset]) => circle(16 * detail, angle => {
        const [across, along] = edge(angle, inset)
        return place(across, y, along)
      })), [place(0, 0.024, long / 2)]])
      // The upper arches over the toes. Its edge is rolled and dips over the instep.
      const [fine, coarse] = [carving.detail, 1].map(detail => shell(samples(5 * detail + 1, i => {
        const share = i / (5 * detail)
        return samples(8 * detail + 1, k => {
          const angle = PI * k / (8 * detail)
          const lip = 0.44 + 0.1 * sin(angle) ** 2
          const t = lip + (0.965 - lip) * share
          const [half, bend] = interpolate(sole, t)
          const high = 0.068 * (1 - share ** 2.6 * 0.72)
          return place(inside * bend + (half - 0.004) * cos(angle), 0.018 + high * sin(angle) ** 0.8, t * long)
        })
      }), (row, share) => (row === 0 ? 0.0075 : 0.005) * (0.8 + 0.2 * sin(PI * share))))
      carving.part(fine.points, fine.indices, 60)
      carving.collider(coarse.points, 0.0003)
    })
  }
}
