import {lerp} from 'math'

import {interpolate} from '../../lib/track.ts'
import {tau} from '../shapes.ts'

const {abs, floor, max, min} = Math
/** how many tubes there would be all around the neck, and how many stations each of them has */
const beads = 80
const perBead = 8
/** how far the collar reaches to either side from the middle of the back */
const reach = 19 / beads * tau
/** a round cord: the share of the way up and how thick it is there */
const cord = [[0, 0], [0.04, 0.003], [0.25, 0.0055], [0.5, 0.0065], [0.75, 0.0055], [0.96, 0.003], [1, 0]]
/** a tube between two of them */
const tube = [[0, 0], [0.03, 0.005], [0.12, 0.0075], [0.5, 0.008], [0.88, 0.0075], [0.97, 0.005], [1, 0]]
/** a drop, which hangs down: also how much of its share of the hem it takes up there */
const drop = [
  [0, 0, 0.3],
  [0.02, 0.003, 0.35],
  [0.06, 0.0065, 0.55],
  [0.14, 0.009, 0.78],
  [0.25, 0.0105, 0.92],
  [0.36, 0.0105, 0.94],
  [0.5, 0.0095, 0.84],
  [0.65, 0.008, 0.66],
  [0.8, 0.007, 0.48],
  [0.93, 0.0065, 0.38],
  [0.98, 0.004, 0.36],
  [1, 0, 0.36],
]
/** From the hem up: the heights each row lies between, its shape and how many of them there would be all around the neck. A cord is a single one. */
const rows = [
  [2.79, 2.883, drop, beads / 2],
  [2.884, 2.898, cord, 0],
  [2.899, 2.963, tube, beads],
  [2.964, 2.978, cord, 0],
  [2.979, 3.035, tube, beads],
  [3.036, 3.052, cord, 0],
] as const

/** where the breastplate needs a section, so every edge of the collar lies on one */
export const heights = rows.flatMap(([from, to, shape]) => shape.map(([share]) => lerp(from, to, share)))
/** how many stations it needs, so every gap between two beads lies on one */
export const stations = beads * perBead

/** How far the broad collar of a pharaoh stands out of the breastplate: rows of tubes between cords, with drops along its hem. */
export default function gorget(height: number, angle: number) {
  const row = rows.find(([from, to]) => height >= from && height <= to)
  if (!row || min(angle, tau - angle) > reach) {
    return 0
  }
  const [from, to, shape, count] = row
  const [thick, breadth = 1] = interpolate(shape, (height - from) / (to - from))
  const place = angle / tau * count
  /** from the middle of a bead to its edge */
  const aside = count ? 2 * abs(place - floor(place) - 0.5) / breadth : 0
  return thick * max(0, 1 - aside ** 2) ** 0.6
}
