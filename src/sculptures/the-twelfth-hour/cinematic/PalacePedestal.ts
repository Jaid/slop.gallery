import type CarvedMesh from '../../lib/CarvedMesh.ts'
import type {PedestalShape} from '../Pedestal.ts'
import type {Side} from '../shapes.ts'
import type {Cut, Station} from './FriezePedestal.ts'

import {samples} from '../../lib/sections.ts'
import FriezePedestal from './FriezePedestal.ts'

/** how broad a tower is, compared to the doorway between two of them */
const towerBreadth = 1.15
/** how many bundles of reeds a tower is made of */
const bundles = 4
/** a bundle across: a share of its breadth and how deep it is there, compared to the groove between two of them */
const reed = [[0, 1], [0.2, 0.22], [0.5, 0], [0.8, 0.22]]
/** half a doorway from its edge inward: a share of its breadth and which of its frames is there */
const doorway = [[0.02, 'frame'], [0.16, 'frame'], [0.18, 'jamb'], [0.31, 'jamb'], [0.33, 'door']] as const
/** how high the step from one course to the next is, which catches the light */
const step = 0.0008
/** The courses of the palace from the ground up: the height each of them ends at, then how deep the parts of its floor plan are cut. The grooves between two reeds count from the front of their tower. */
const courses = [
  // height, towers, grooves, then the nested frames of the doorways: frame, jamb, door
  [0.174, 0, 0, 0, 0, 0],
  [0.318, 0, 0.0045, 0.004, 0.0085, 0.0135],
  // the rolled up mat above the door
  [0.333, 0, 0.0045, 0.004, 0.0085, 0.0045],
  [0.35, 0, 0.0045, 0.004, 0.0085, 0.0085],
  [0.366, 0, 0.0045, 0.004, 0.004, 0.004],
  // the lintel across all of it
  [0.383, 0, 0, 0, 0, 0],
  [0.388, 0.005, 0, 0.013, 0.013, 0.013],
  [0.398, 0.001, 0, 0.013, 0.013, 0.013],
  [0.403, 0.005, 0, 0.013, 0.013, 0.013],
  [0.413, 0.001, 0, 0.013, 0.013, 0.013],
  [0.418, 0.005, 0, 0.013, 0.013, 0.013],
  // the crowns, which stand free before the shade beneath the cornice
  [0.465, 0, 0.0045, 0.013, 0.013, 0.013],
  [0.476, 0.013, 0, 0.013, 0.013, 0.013],
]

type Part = 'door' | 'frame' | 'jamb' | 'tower'
type Spot = Station & {
  /** how deep it is between two reeds, from 0 on the middle of one to 1 in the groove */
  groove?: number
  part: Part
}

/**
 * A pedestal like the palace on the stela of King Djet, whose name is the cobra above it: towers of bundled reeds with nested doorways between them.
 *
 * As everything on it runs straight up, it is a floor plan with niches that changes from course to course.
 */
export default class extends FriezePedestal<Spot> {
  constructor(mesh: CarvedMesh, shape: PedestalShape, x: number, z: number, private readonly side: Side) {
    super(mesh, shape, x, z)
  }

  protected override getCuts({groove = 0, part}: Spot) {
    return courses.flatMap(([end, tower, reeds, frame, jamb, door], i): Array<Cut> => {
      const depth = {
        door,
        frame,
        jamb,
        tower,
      }[part] + groove * reeds
      const from = i ? courses[i - 1][0] + step / 2 : this.shape.face[0][0]
      const to = i === courses.length - 1 ? this.shape.face[1][0] : end - step / 2
      return [[from, depth], [to, depth]]
    })
  }

  /** Only the front and the side toward the obelisk can be seen. The balustrade of the stairs covers the inner end of the front. */
  protected override getStations() {
    const {side} = this
    const outside = side > 0 ? 1 : 3
    return samples(4, face => {
      if (face === 0) {
        return this.palace(face, 3, side > 0 ? -0.93 : -1, side > 0 ? 1 : 0.93)
      }
      return face === outside ? this.palace(face, 4, -1, 1) : [-1, 1].map((along): Spot => ({
        along,
        part: 'tower',
        side: face,
      }))
    }).flat()
  }

  /** A row of towers on one side, from one place on it to another. The cut corners at its ends are reeds as well. */
  private palace(side: number, towers: number, from: number, to: number) {
    const breadth = (to - from) / (towers * towerBreadth + towers - 1)
    const spots: Array<Spot> = []
    const add = (along: number, part: Part, groove = 0, past = 0) => spots.push({
      along,
      groove,
      part,
      past,
      side,
    })
    add(-1, 'tower', 0, 0.3)
    if (from > -1) {
      add(-1, 'tower')
    }
    for (let i = 0; i < towers; i++) {
      const start = from + i * (towerBreadth + 1) * breadth
      const end = start + towerBreadth * breadth
      for (let k = 0; k < bundles; k++) {
        for (const [share, groove] of reed) {
          add(start + (k + share) / bundles * (end - start), 'tower', groove)
        }
      }
      add(end, 'tower', 1)
      if (i === towers - 1) {
        break
      }
      for (const [share, part] of doorway) {
        add(end + share * breadth, part)
      }
      for (const [share, part] of doorway.toReversed()) {
        add(end + (1 - share) * breadth, part)
      }
    }
    if (to < 1) {
      add(1, 'tower')
    }
    add(1, 'tower', 0, 0.3)
    return spots
  }
}
