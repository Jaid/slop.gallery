import type {Section} from '../lib/sections.ts'
import type {Point} from './places.ts'

import {degreesToRadians} from 'math'
import {Euler} from 'three/webgpu'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, v} from '../lib/sections.ts'
import {byBed, rug} from './places.ts'

const {cos, sin} = Math

type Folded = {
  /** where it lies, in the bed’s own frame */
  at: Point
  /** how far its wings are raised, as a share of their length */
  raised?: number
  /** about as much as from its middle to the tip of a wing, in meters */
  size: number
  /** how far it is turned around, how far it has tipped forward and to its left, in degrees */
  turned: Point
}

/** The last one she folded lies where her head was. */
const flock: ReadonlyArray<Folded> = [
  {
    at: [-0.76, 0.671, 0.05],
    raised: 0.3,
    size: 0.125,
    turned: [70, -4, 5],
  },
  {
    at: [-0.4, 0.545, -0.24],
    raised: 0.22,
    size: 0.115,
    turned: [78, 0, 0],
  },
  {
    at: [-0.4, 0.545, 0.2],
    raised: 0.45,
    size: 0.11,
    turned: [238, 0, 0],
  },
  {
    at: [-0.93, rug.groove + 0.002, 1.03],
    raised: 0.28,
    size: 0.125,
    turned: [35, 0, 0],
  },
  {
    at: [-0.36, rug.groove + 0.002, 1.12],
    raised: 0.18,
    size: 0.115,
    turned: [-65, 0, 0],
  },
]

/** The small paper cranes that came before the great one, for which a wish is granted. */
export default class Senbazuru extends CarvedSegment {
  override apply() {
    for (const folded of flock) {
      this.fold(folded)
    }
  }

  /** a crane as everybody folds it: a body with a hump, a neck with a bent head, a tail and two creased wings */
  private fold({at, raised = 0.4, size, turned}: Folded) {
    const {carving} = this.mesh
    const [around, forward, aside] = turned.map(degreesToRadians)
    const pose = new Euler(forward, around, aside, 'YXZ')
    const place = (x: number, y: number, z: number) => {
      const spot = v(x, y, z).multiplyScalar(size).applyEuler(pose)
      return byBed(at[0] + spot.x, at[1] + spot.y, at[2] + spot.z)
    }
    const spike = (center: Point, wide: number, high: number) => circle(4, angle => place(center[0] + wide * cos(angle), center[1] + high * sin(angle), center[2]))
    const crease = 12
    carving.unite(() => {
      const forms: Array<Array<Section>> = [
        [[place(0, 0.12, 0.4)], [place(0.2, 0.2, 0), place(0, 0.46, 0), place(-0.2, 0.2, 0), place(0, 0, 0)], [place(0, 0.12, -0.4)]],
        [[place(0, 0.14, 0.14)], spike([0, 0.16, 0.24], 0.07, 0.085), spike([0, 0.78, 0.66], 0.022, 0.035), [place(0, 0.54, 0.98)]],
        [[place(0, 0.14, -0.14)], spike([0, 0.16, -0.24], 0.075, 0.08), [place(0, 0.72, -0.84)]],
      ]
      for (const rows of forms) {
        carving.loft(() => rows, [], false, crease)
      }
      for (const side of [-1, 1]) {
        const upper = [place(side * 0.09, 0.2, 0.31), place(side * 0.07, 0.38, 0), place(side * 0.09, 0.2, -0.31), place(side * 1.2, 0.2 + raised, 0.02)]
        const under = [place(side * 0.09, 0.16, 0.31), place(side * 0.07, 0.34, 0), place(side * 0.09, 0.16, -0.31), place(side * 1.18, 0.175 + raised, 0.02)]
        const indices = [0, 1, 3, 1, 2, 3, 4, 7, 5, 5, 7, 6, 0, 3, 7, 0, 7, 4, 3, 2, 6, 3, 6, 7, 1, 0, 4, 1, 4, 5, 2, 1, 5, 2, 5, 6]
        carving.part([...upper, ...under], indices, crease)
        carving.collider([...upper, ...under], 0.02 * size ** 3)
      }
    })
  }
}
