import type {Course} from '../ashlar.ts'

import {lerp} from 'math'

import {v} from '../../lib/sections.ts'
import Pedestal from '../Pedestal.ts'

const {sign, SQRT2} = Math
/** how much shorter a side gets at either end, compared to how deep it is cut */
const narrowing = SQRT2 - 1
/** how deep the niche is that the frieze is let into, which is more than anything is carved into it */
const niche = 0.016
/** how far the frieze reaches past its niche into the block, so nothing gapes between them */
const root = 0.003
const inset = ([height, width, depth]: Course): Course => [height, width - niche, depth - niche]

/** a place on the way around a pedestal */
export type Station = {
  /** how far it is along the straight part of its side, from -1 on one end to 1 on the other */
  along: number
  /** how far it is past that on the cut corner, which has its middle at 1 */
  past?: number
  /** which side it is on: the front, the right one, the back or the left one */
  side: number
}
/** a height and how deep the frieze is cut there */
export type Cut = readonly [height: number, depth: number]

/** A pedestal with a frieze around its face. That is a ring of its own in a niche of the block, so only the ring has as many corners as what is carved into it. The outline stays the same. */
export default abstract class FriezePedestal<Place extends Station = Station> extends Pedestal {
  override apply() {
    super.apply()
    const [[bottom], [top]] = this.shape.face
    const [from, to] = [bottom - root, top + root]
    this.mesh.carving.weave(this.getStations().map(station => {
      const cuts = this.getCuts(station)
      const outside: ReadonlyArray<Cut> = [[from, cuts[0][1]], ...cuts, [to, cuts.at(-1)![1]]]
      return [...outside, [to, niche + root], [from, niche + root]].map(([height, depth]) => this.at(station, height, depth))
    }), {
      // The corners of the block are cut at 45° and stay sharp.
      crease: 40,
      periodic: true,
      sheared: true,
    })
  }

  /** what is carved in at a station, from the bottom to the top, with as many cuts at every one of them */
  protected abstract getCuts(station: Place): ReadonlyArray<Cut>

  protected override getFace(isSimple: boolean) {
    const [from, to] = this.shape.face
    return isSimple ? super.getFace(true) : [from, inset(from), inset(to), to]
  }

  /** half the width and half the depth of the face at a height */
  protected getSize(height: number) {
    const [from, to] = this.shape.face
    const share = (height - from[0]) / (to[0] - from[0])
    return [lerp(from[1], to[1], share), lerp(from[2], to[2], share)]
  }

  /** all places on the way around at which the pattern bends */
  protected abstract getStations(): Array<Place>

  private at({along, past = 0, side}: Station, height: number, depth: number) {
    const {shape: {arris}, x, z} = this
    const size = this.getSize(height)
    // Whatever is cut goes straight in, except next to a corner, whose edges come closer to each other the deeper it is.
    const corner = past * (arris - (1 - narrowing) * depth) / 2
    const out = size[1 - side % 2] - depth - corner
    const aside = along * (size[side % 2] - arris) - narrowing * depth * along ** 9 + sign(along) * corner
    const turn = side < 2 ? 1 : -1
    return side % 2 ? v(x + turn * out, height, z - turn * aside) : v(x + turn * aside, height, z + turn * out)
  }
}
