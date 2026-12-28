import type {Press} from './pleats.ts'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {samples, v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import {vector} from './places.ts'
import carvePleats from './pleats.ts'

/** The arm from the shoulder over the elbow to the wrist: where its leading edge is, where its other edge is and half as thick as it is between them. At a joint, one edge goes on farther than the other, which folds a wedge into it. */
const arm = [
  [[0.12, 2.66, 0.14], [0.26, 2.3, 0.12], 0.06],
  [[0.46, 2.79, 0], [0.725, 2.565, -0.085], 0.085],
  [[0.56, 2.93, -0.05], [0.75, 2.61, -0.1], 0.085],
  [[0.625, 3.47, -0.19], [0.86, 3.24, -0.26], 0.06],
  [[0.64, 3.53, -0.21], [0.93, 3.5, -0.28], 0.075],
] as const
/** From the leading edge down to beside the body: where a crease ends and where it comes out from under the arm. */
const fan = [
  [0, 1.1, 5.07, -0.44, 0.8, 3.5, -0.25],
  [0.0833, 1.27, 4.84, -0.5, 0.8, 3.42, -0.25],
  [0.2, 1.42, 4.62, -0.54, 0.8, 3.3, -0.24],
  [0.4, 1.51, 4.02, -0.57, 0.75, 3.08, -0.2],
  [0.6, 1.52, 3.32, -0.54, 0.68, 2.86, -0.14],
  [0.8, 1.42, 2.66, -0.45, 0.6, 2.68, -0.07],
  [1, 1.12, 2.2, -0.33, 0.4, 2.48, 0.02],
] as const
const folds = 6

/** The other wing is still paper. While the living one consists of more than a hundred feathers, this one is folded from a single sheet: a few broad pleats that open from under an arm of flat plates. */
export default class PaperWing extends CarvedSegment {
  protected readonly press?: Press

  override apply() {
    this.arm()
    carvePleats(this.mesh.carving, samples(2 * folds + 1, i => {
      const [x, y, z, ...root] = interpolate(fan, i / (2 * folds))
      const from = v(root[0], root[1], root[2])
      // Except for the first crease, the valleys end short of the ridges, so every panel is cut at a slant.
      return [from, v(x, y, z).lerp(from, i % 2 || i === 0 ? 0 : 0.06)] as const
    }), 0.1, this.press)
  }

  /** It starts within the body and runs out into a point that lies over the first pleats. */
  protected arm() {
    this.mesh.carving.loft(() => [[v(0.1, 2.46, 0.13)], ...arm.map(([leading, other, thick]) => {
      const [from, to] = [vector(leading), vector(other)]
      const middle = from.clone().lerp(to, 0.4)
      const out = v(0.3, 0, 1).setLength(thick)
      return [from, middle.clone().add(out), to, middle.sub(out)]
    }), [v(0.955, 4.44, -0.34)]], [2, 3, 4, 5], false, 4)
  }
}
