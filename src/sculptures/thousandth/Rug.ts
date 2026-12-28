import type {Section} from '../lib/sections.ts'

import {wrap} from 'math'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {samples} from '../lib/sections.ts'
import {byBed, rug} from './places.ts'

const {cos, floor, min, PI, sin} = Math
/** How many steps each ring takes around a corner, from the border of the rug to its middle. Every other ring is the crest of a braid, those between them are the grooves. */
const steps = [4, 4, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1]
/** how broad a braid is */
export const braid = 2 * rug.breadth / steps.length

/** A lap around the rug, `inset` from its border: four round corners with straight sides between them. `at` tells where one is after a part of the way and which direction is outward there. */
export const lap = (inset: number) => {
  const [halfX, halfZ] = [rug.length - inset, rug.breadth - inset]
  // The corners get tighter toward the middle.
  const round = min(0.8 * halfZ, rug.round * (0.1 + 0.9 * halfZ / rug.breadth))
  const arc = PI / 2 * round
  const side = 2 * (halfZ - round)
  const half = 2 * arc + side + 2 * (halfX - round)
  /** the way to where a corner begins */
  const cornerAt = (corner: number) => floor(corner / 2) * half + corner % 2 * (arc + side)
  return {
    arc,
    at: (way: number) => {
      const rest = wrap(way, 0, 2 * half)
      const corner = [3, 2, 1].find(index => rest >= cornerAt(index)) ?? 0
      const past = rest - cornerAt(corner)
      const angle = PI / 2 * (corner - 1 + min(1, past / arc))
      const [outX, outZ] = [cos(angle), sin(angle)]
      const straight = past - min(arc, past)
      return {
        outX,
        outZ,
        x: (corner < 2 ? 1 : -1) * (halfX - round) + round * outX - straight * outZ,
        z: (corner % 3 ? 1 : -1) * (halfZ - round) + round * outZ + straight * outX,
      }
    },
    cornerAt,
    length: 2 * half,
  }
}

/** The rag rug beside the bed, sewn together from braids that run around its middle. The sheet, her slippers and two of the cranes lie on it, which makes them one stone with the bed. */
export default class Rug extends CarvedSegment {
  override apply() {
    this.mesh.carving.loft(detail => {
      const {border, top} = this.body(detail === 1)
      const rings = steps.map((count, i) => this.ring(i ? i / 2 * braid : border, i % 2 ? top : rug.groove, count))
      const middle = [1, -1].map(side => this.place(side * (rug.length - rug.breadth), rug.groove, 0))
      return [[this.place(0, 0, 0)], this.ring(border, 0, steps[0]), ...rings, middle]
    }, [], false, 25)
  }

  /** how far within its outline it begins and how high its braids are */
  protected body(_isSimple: boolean) {
    return {
      border: 0,
      top: rug.top as number,
    }
  }

  /** a place around the middle of the rug */
  protected place(x: number, y: number, z: number) {
    return byBed(rug.x + x, y, rug.z + z)
  }

  /** a ring that has nothing between its corners, as its sides are straight */
  private ring(inset: number, height: number, count: number): Section {
    const {arc, at, cornerAt} = lap(inset)
    return samples(4, corner => samples(count + 1, i => {
      const {x, z} = at(cornerAt(corner) + arc * i / count)
      return this.place(x, height, z)
    })).flat()
  }
}
