import {circle, samples, v} from '../../lib/sections.ts'
import {rug} from '../places.ts'
import Rug, {braid, lap} from '../Rug.ts'

const {cos, max, PI, round, sin} = Math
/** half as wide and half as thick as a strand is */
const [wide, thick] = [0.0135, 0.0055]
/** how far a strand sways to either side of its braid, how far it rises over the others and dives under them, and how long it takes until it is back on the same side */
const sway = 0.5 * braid - wide
const rise = 0.0045
const period = 0.12
/** how many sections a strand has in a period */
const sections = 14

/** the same rug with the three strands that each of its braids is plaited from */
export default class extends Rug {
  override apply() {
    super.apply()
    for (let hand = 1, inset = braid / 2; inset < rug.breadth; hand *= -1, inset += braid) {
      this.plait(inset, hand)
    }
  }

  /** Under the strands, it only fills the gaps between them. */
  protected override body(isSimple: boolean) {
    return isSimple ? super.body(isSimple) : {
      border: 0.012,
      top: rug.groove - 0.0005,
    }
  }

  /** Plaits one braid, every other one by the other `hand`. After a lap, each of its strands is back where it started. */
  private plait(inset: number, hand: number) {
    const {at, length} = lap(inset)
    const count = sections * round(length / period)
    for (let strand = 0; strand < 3; strand++) {
      const middle = (i: number) => {
        const turn = 2 * PI * (i / sections + strand / 3)
        const {outX, outZ, x, z} = at(length * i / count)
        // The braids lie farther apart around the corners.
        const aside = hand * sway * (1 + 0.35 * (2 * outX * outZ) ** 2) * sin(turn)
        return v(x + aside * outX, 0.009 + rise * sin(2 * turn), z + aside * outZ)
      }
      this.mesh.carving.weave(samples(count, i => {
        const along = middle(i + 0.5).sub(middle(i - 0.5)).normalize()
        const side = v(0, 1, 0).cross(along).normalize()
        const up = along.clone().cross(side)
        return circle(8, angle => {
          const {x, y, z} = middle(i).addScaledVector(side, wide * cos(angle)).addScaledVector(up, thick * sin(angle))
          // What would reach into the floor is flat.
          return this.place(x, max(0.0005, y), z)
        })
      }), {periodic: true})
    }
  }
}
