import type {PedestalShape} from './Pedestal.ts'
import type {Side} from './shapes.ts'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, curve, samples, v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import ashlar from './ashlar.ts'
import Pedestal from './Pedestal.ts'
import {sides, tau} from './shapes.ts'

const {abs, cos, PI, sin} = Math
/** half as wide as a needle is where it stands and where its point begins, with the heights of both */
const needle = {
  bottom: 0.436,
  half: 0.131,
  taper: 0.052 / 0.628,
} as const
/** what a needle stands on */
export const plinth: PedestalShape = {
  arris: 0.018,
  base: [[0.141, 0.234, 0.224], [0.187, 0.234, 0.224]],
  cornice: [[0.36, 0.216, 0.206], [0.38, 0.216, 0.206], [0.401, 0.189, 0.179]],
  face: [[0.206, 0.208, 0.198], [0.331, 0.199, 0.189]],
}
/** the disk of the sun with its rim, from its root in the stone: radius and how far it stands out */
const disk = [[0, -0.005], [0.062, -0.004], [0.06, 0.016], [0.044, 0.016], [0.038, 0.002], [0.019, 0.003], [0.014, 0.014], [0, 0.019]]

/** the heights of the signs on a flank: the middles of the first ones and the root of the lotus */
type Signs = {
  boat: number
  lotus: number
  sun: number
  waves: ReadonlyArray<number>
}
const noon: Signs = {
  boat: 0.831,
  lotus: 0.466,
  sun: 0.966,
  waves: [0.767, 0.717],
}

/** The two needles in front of the gate. */
export default class Obelisks extends CarvedSegment {
  override apply() {
    for (const side of sides) {
      this.obelisk(side)
    }
  }

  protected getPlinth(x: number, z: number) {
    return new Pedestal(this.mesh, plinth, x, z)
  }

  /** Carves the way of the sun into one flank of a needle, `turn` from the front: its disk, its boat, two waves and a lotus. */
  protected inscribe(side: Side, turn: number, {boat = noon.boat, detail = this.mesh.carving.detail, lotus = noon.lotus, sun = noon.sun, waves = noon.waves}: {
    detail?: number
  } & Partial<Signs> = {}) {
    const {carving} = this.mesh
    const {x, z} = this.center(side)
    /** a place on the flank, by how far it is from its middle, its height and how far it stands out */
    const at = (aside: number, height: number, out: number) => {
      const half = needle.half - (height - needle.bottom) * needle.taper
      return v(x + sin(turn) * (half + out) + aside * cos(turn), height, z + cos(turn) * (half + out) - aside * sin(turn))
    }
    carving.weave(curve(disk, detail).map(([radius, out]) => circle(radius ? 12 * detail : 1, angle => at(radius * sin(angle), sun + radius * cos(angle), out))), {crease: 48})
    /** A raised line that runs across the flank or up along it. `shape` tells how far it is off its course and half its breadth. */
    const line = (from: number, to: number, steps: number, shape: (t: number) => readonly [offset: number, half: number], isUpright = false) => {
      carving.weave(samples(steps * detail + 1, i => {
        const t = i / (steps * detail)
        const along = from + (to - from) * t
        const [offset, half] = shape(t)
        return circle(i === 0 || t === 1 ? 1 : 5 * detail, angle => {
          const beside = offset + half * cos(angle)
          const out = 0.012 * sin(angle) + 0.004
          return isUpright ? at(beside, along, out) : at(along, beside, out)
        })
      }))
    }
    // The hull sweeps up at both ends.
    line(-0.086, 0.086, 8, t => [boat + 0.054 * (2 * t - 1) ** 4, 0.024 * (1 - (2 * t - 1) ** 2)])
    for (const height of waves) {
      line(-0.095, 0.095, 8, t => [height + 0.012 * cos(3 * tau * t), 0.01])
    }
    for (const petal of [-2, -1, 0, 1, 2]) {
      line(lotus, lotus + 0.21 - 0.021 * abs(petal), 5, t => [
        side * interpolate([[0, 0], [0.51, petal * 0.018], [1, petal * 0.048]], t)[0],
        0.019 * sin(PI * t),
      ], true)
    }
  }

  protected obelisk(side: Side) {
    const {carving} = this.mesh
    const {x, z} = this.center(side)
    this.getPlinth(x, z).apply()
    carving.loft(() => ashlar(x, z, [
      [0.388, 0.144, 0.144],
      [0.422, 0.144, 0.144],
      [needle.bottom, needle.half, needle.half],
      [1.064, 0.079, 0.079],
      [1.253, 0, 0],
    ], 0.006), [], false, 32)
    this.inscribe(side, 0)
  }

  private center(side: Side) {
    return {
      x: 0.875 * side,
      z: 0.99,
    }
  }
}
