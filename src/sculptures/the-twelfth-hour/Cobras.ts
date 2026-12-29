import type {PedestalShape} from './Pedestal.ts'
import type {Side} from './shapes.ts'

import {smoothstep} from 'math'

import {circle, curve, samples, v} from '../lib/sections.ts'
import Pedestal from './Pedestal.ts'
import {sides, tau} from './shapes.ts'
import StrokedSegment from './StrokedSegment.ts'

const {cos, sin} = Math
/** what a cobra is coiled up on */
export const pedestal: PedestalShape = {
  arris: 0.011,
  base: [],
  cornice: [[0.507, 0.118, 0.145], [0.523, 0.118, 0.145]],
  face: [[0.132, 0.111, 0.14], [0.476, 0.101, 0.135]],
}
/** a hood from the root to the nape: height, half its breadth, half its depth and how far it leans forward */
export const hood = [
  [0.528, 0, 0.016, 0],
  [0.553, 0.038, 0.033, 0.05],
  [0.601, 0.029, 0.027, 0.072],
  [0.646, 0.047, 0.025, 0.078],
  [0.741, 0.113, 0.024, 0.062],
  [0.795, 0.123, 0.027, 0.05],
  [0.836, 0.085, 0.031, 0.056],
  [0.844, 0.039, 0.035, 0.066],
  [0.882, 0, 0, 0.073],
]

/** Two uraei that guard the stairs, each reared up from its own coil. */
export default class Cobras extends StrokedSegment {
  override apply() {
    for (const side of sides) {
      this.cobra(side)
    }
  }

  protected getPedestal(x: number, z: number, _side: Side) {
    return new Pedestal(this.mesh, pedestal, x, z)
  }

  /** the rows of a hood, like those of its table */
  protected rows(detail: number) {
    return curve(hood, detail)
  }

  /** how far the plates on the belly stand out */
  protected scutes(_isSimple: boolean, _height: number, _angle: number) {
    return 0
  }

  private cobra(side: Side) {
    const {carving} = this.mesh
    const x = 0.478 * side
    const z = 0.597
    this.getPedestal(x, z, side).apply()
    carving.loft(detail => samples(16 * detail + 1, i => {
      const t = i / (16 * detail)
      const turn = tau * 1.328 * (t - 1)
      const thick = 0.029 * (0.7 + 0.3 * t) * smoothstep(0, 0.28, t)
      return circle(i === 0 || t === 1 ? 1 : 6 * detail, angle => {
        const radius = 0.103 * (1 - 0.49 * t) + thick * cos(angle)
        return v(x + side * radius * sin(turn), 0.517 + 0.058 * t + thick * sin(angle), z + radius * cos(turn))
      })
    }))
    carving.unite(() => {
      carving.loft(detail => this.rows(detail).map(([height, breadth, depth, lean]) => circle(breadth ? 16 * detail : 1, angle => {
        const aside = breadth * sin(angle)
        const spread = smoothstep(0.646, 0.74, height) * smoothstep(0.844, 0.795, height)
        // Six ribs spread the hood around the round neck in its middle, and its edges curl backward.
        const out = lean + (depth + spread * 0.007 * cos(6 * angle) + 0.024 * cos(angle) ** 6) * cos(angle) - 5 * aside * aside + this.scutes(detail === 1, height, angle)
        return v(x + aside, height, z + out)
      })))
      // Its head turns a little toward the visitor on the stairs.
      this.stroke([
        [0, 0.798, 0.047, 0],
        [0, 0.844, 0.079, 0.044, 0.044],
        [0.004, 0.848, 0.1, 0.05, 0.043],
        [0.01, 0.851, 0.131, 0.04, 0.037],
        [0.018, 0.844, 0.161, 0.033, 0.023],
        [0.018, 0.838, 0.178, 0.025, 0.019],
        [0.019, 0.835, 0.188, 0],
      ].map(([inward, y, ahead, breadth, depth]) => [v(x - inward * side, y, z + ahead), breadth, depth]), {
        guide: v(0, 1, 0),
        isBlunt: true,
        stations: 10,
      })
      for (const eye of sides) {
        this.cabochon(v(x - 0.008 * side + 0.031 * eye, 0.86, z + 0.132), [0.013, 0.013, 0.014], {
          stations: 6,
          steps: 4,
        })
      }
    })
  }
}
