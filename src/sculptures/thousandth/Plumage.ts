import type CarvedMesh from '../lib/CarvedMesh.ts'
import type Crane from './Crane.ts'
import type {Finish} from './feather.ts'
import type {Press} from './pleats.ts'
import type Sheet from './Sheet.ts'

import {lerp, smoothstep, wrap} from 'math'

import randomOf from '#src/lib/randomOf.ts'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {samples, v} from '../lib/sections.ts'
import {standard} from './Crane.ts'
import plume, {bent, cuts} from './feather.ts'
import carvePleats from './pleats.ts'
import {pleats as pleatCount} from './Sheet.ts'

const {PI} = Math
/** From the sheet up to the neck: the share of the way to the skull they grow at, how many there are around it, how long and half how broad they are, how much of a living feather they are, how far their tips stand off and how much of the back they leave free for the child, in radians. */
const rows = [
  [0.19, 5, 0.27, 0.08, 0, 0.035, 2],
  [0.24, 6, 0.3, 0.076, 0.25, 0.026, 1.8],
  [0.29, 8, 0.33, 0.077, 0.55, 0.024, 1.35],
  [0.345, 10, 0.3, 0.07, 0.8, 0.021, 1.15],
  [0.395, 12, 0.26, 0.062, 1, 0.018, 0.75],
  [0.44, 12, 0.22, 0.056, 1, 0.017, 0.6],
  [0.485, 12, 0.18, 0.045, 1, 0.014, 0],
] as const

type Row = typeof rows[number]

type Plume = {
  angle: number
  seed: number
}

/** What covers her body. Its lowest blades are still paper, folded along the middle and pointed. Row by row they round off, get a shaft and become feathers. */
export default class Plumage extends CarvedSegment<CarvedMesh & {
  readonly crane: Crane
  readonly sheet: Sheet
}> {
  protected readonly press?: Press

  override apply() {
    const {carving} = this.mesh
    for (const [index, row] of rows.entries()) {
      const plumes = this.place(index, row)
      // There is hardly any air between them, so a few at a time make one collider.
      for (let from = 0; from < plumes.length; from += 3) {
        carving.unite(() => {
          for (const one of plumes.slice(from, from + 3)) {
            this.grow(one, row)
          }
        })
      }
    }
    this.peel()
    this.rump()
    this.tail()
  }

  /** what makes a feather finer than in realtime, by its length, by half its breadth and by how much of a living one it is */
  protected finish(_isSimple: boolean, _seed: number, _length: number, _breadth: number, _life: number): Finish {
    return {}
  }

  /** Carves a plume. It follows the curve of the body and only lifts off it toward its tip. */
  private grow({angle, seed}: Plume, [share, , length, breadth, life, flare]: Row) {
    const {carving, crane} = this.mesh
    const at = 0.915 * share
    const facing = crane.off(at, angle)
    const long = length * (1 + 0.2 * (randomOf(seed, 2) - 0.5))
    const line = (t: number) => crane.on(at - t * long / standard, angle, lerp(-0.006, flare, t ** 1.3) + 0.012 * Math.sin(PI * t))
    const steps = length < 0.25 ? cuts.small : cuts.covert
    const shape = {
      breadth,
      camber: lerp(0.5, 0.3, life),
      facing: () => facing.clone(),
      isLying: true,
      life,
      shaft: line,
      stout: 0.005 + 0.014 * long,
    }
    carving.loft(detail => plume(detail, steps, shape, this.finish(detail === 1, seed, long, breadth, life)), [], false, lerp(20, 60, smoothstep(0, 0.5, life)))
  }

  /** The ridges of the sheet’s pleats come loose toward the bed, each in a blade of paper with the same crease. */
  private peel() {
    const {carving, crane, sheet} = this.mesh
    const feet = [-1, 1].map(side => crane.on(0.1, side * 0.98, 0.075))
    // the pleat, from where on it comes loose and where its point is
    const blades = [...samples(pleatCount / 2, i => [2 * i, 0.93, 0.67 + 0.1 * randomOf(i, 41), 0.07]), ...samples(2, i => [14 * i + 5, 0.8, 0.6 + 0.05 * randomOf(i, 42), 0.042])]
    for (const [i, high, low, breadth] of blades) {
      const line = (t: number) => sheet.ridge(i, lerp(high, low, t), 0.004 + 0.075 * t ** 2.4)
      if (feet.some(foot => foot.distanceTo(line(0.75)) < 0.2)) {
        continue // The feet of the child hang here.
      }
      const facing = (t: number) => {
        const share = lerp(high, low, t)
        return sheet.ridge(i, share, 0.05).sub(sheet.ridge(i, share, 0))
      }
      carving.loft(detail => plume(detail, cuts.blade, {
        breadth,
        camber: 0.7,
        facing,
        isLying: true,
        life: 0,
        shaft: line,
        stout: 0.011,
      }), [], false, 20)
    }
  }

  /** where the plumes of a row grow around the body, except for where the child lies and where the living wing comes out */
  private place(index: number, [share, count, , , , , free]: Row): Array<Plume> {
    const plumes = samples(count, i => {
      const seed = 700 + index * 30 + i
      const shift = 0.24 * (randomOf(seed) - 0.5) + (free ? 0.5 : 0.5 * (index % 2))
      return {
        angle: wrap(lerp(free, 2 * PI - free, (i + shift) / count), -PI, PI),
        seed,
      }
    })
    return plumes.filter(({angle}) => share < 0.38 || share > 0.46 || angle < -1.35 || angle > -0.8)
  }

  /** The down of the rump runs out over the root of the tail. */
  private rump() {
    const {carving, crane} = this.mesh
    carving.unite(() => {
      for (let i = 0; i < 3; i++) {
        const angle = 0.26 * (i - 1) + 0.05
        const [at, facing] = [0.122 - 0.01 * Math.abs(i - 1), crane.off(0.11, angle)]
        const start = crane.on(at, angle, -0.025)
        const end = start.clone().lerp(this.tailward(0.5 + 0.3 * (i - 1)), 0.4).addScaledVector(facing, 0.05)
        carving.loft(detail => plume(detail, cuts.covert, {
          breadth: 0.085,
          camber: 0.4,
          facing: () => facing.clone(),
          isLying: true,
          life: 1,
          shaft: bent(start, end, facing.clone().multiplyScalar(0.03)),
          stout: 0.011,
        }, this.finish(detail === 1, 960 + i, 0.4, 0.085, 1)))
      }
    })
  }

  /** Her tail is a folded fan that hangs from under her back over the folds of the sheet. */
  private tail() {
    const from = this.mesh.crane.on(0.062, 0, -0.08)
    carvePleats(this.mesh.carving, samples(9, i => [from.clone().add(v(0.1, 0, 0.05).multiplyScalar(1 - i / 4)), this.tailward(1 - i / 8)] as const), 0.065, this.press)
  }

  /** a place on the end of the tail, from 0 to 1 */
  private tailward(place: number) {
    return this.mesh.crane.on(0.062, 0, -0.08).add(v(0.26 + 0.8 * (place - 0.5), -0.46, -0.6 + 0.16 * (place - 0.5)))
  }
}
