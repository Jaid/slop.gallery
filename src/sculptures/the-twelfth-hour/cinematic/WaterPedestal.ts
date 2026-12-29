import type CarvedMesh from '../../lib/CarvedMesh.ts'
import type {PedestalShape} from '../Pedestal.ts'
import type {Cut, Station} from './FriezePedestal.ts'

import {samples} from '../../lib/sections.ts'
import FriezePedestal from './FriezePedestal.ts'

const {abs, min, round, sign, SQRT1_2} = Math
/** how long a wave is about, how far it goes up and down, and how far it is from one row to the next */
const wave = {
  height: 0.0105,
  length: 0.07,
  pitch: 0.0385,
} as const
/** how much of a wave its crest is rounded over, to either side */
const crest = 0.1
/** where the rounding of a crest has its corners */
const rounding = [-1, -0.5, 0, 0.5, 1]
/** A wave from its lower to its upper edge: how far off its middle and how deep it is there. As in sunk relief, only its outline is cut, and it swells almost up to the face again between that. */
const relief = [[-0.0115, 0], [-0.01, 0.0085], [-0.0058, 0.003], [0, 0.001], [0.0058, 0.003], [0.01, 0.0085], [0.0115, 0]]
/** a zigzag from 1 down to -1 and back, with its crests rounded */
const zigzag = (phase: number) => {
  const step = abs(phase - round(phase))
  const toCrest = min(step, 0.5 - step)
  const fall = toCrest < crest ? 2 * crest + 2 * toCrest ** 2 / crest : 4 * toCrest
  return (step < 0.25 ? 1 : -1) * (1 - fall)
}

type Ripple = Station & {
  /** how far the waves are up or down there */
  rise: number
}

/**
 * A pedestal in water: rows of zigzags like those painted on the walls of tombs.
 *
 * The sections of the mesh stand where the waves bend, and its rows follow them, so every edge is exact. As a crest lies on every corner of the block, the waves run around it without a break.
 */
export default class extends FriezePedestal<Ripple> {
  constructor(mesh: CarvedMesh, shape: PedestalShape, x: number, z: number, private readonly rows: number) {
    super(mesh, shape, x, z)
  }

  private get middle() {
    const [[from], [to]] = this.shape.face
    return (from + to) / 2
  }

  protected override getCuts({rise}: Ripple) {
    return samples(this.rows, i => relief.map(([aside, depth]): Cut => [this.middle + rise + (i - (this.rows - 1) / 2) * wave.pitch + aside, depth])).flat()
  }

  protected override getStations() {
    const {arris} = this.shape
    /** half as long as the face of a cut corner, in the middle of which two sides meet */
    const cut = arris * SQRT1_2
    // Every side begins with the crest on its first corner and ends before the one on the next.
    return samples(4, side => {
      const straight = this.getSize(this.middle)[side % 2] - arris
      const half = straight + cut
      const count = round(2 * half / wave.length)
      const bends = samples(2 * count, i => rounding.map(share => i / 2 + share * crest)).flat().map(phase => (phase / count - 0.5) * 2 * half)
      return [...bends, -straight, straight].toSorted((a, b) => a - b).map((along): Ripple => ({
        along: min(1, abs(along) / straight) * sign(along),
        past: abs(along) > straight ? (abs(along) - straight) / cut : 0,
        rise: wave.height * zigzag((along / half + 1) / 2 * count),
        side,
      }))
    }).flat()
  }
}
