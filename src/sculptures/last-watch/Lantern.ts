import type {Section} from '../lib/sections.ts'

import {DEGREES_TO_RADIANS as degrees} from 'math'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, curve, middle, samples} from '../lib/sections.ts'
import {at} from './Tower.ts'

const {cos, sin} = Math

type Course = readonly [height: number, radius: number]

/** the floor of the gallery */
export const floor = 3.6
/** posts of the railing and pillars of the lantern room, each right above a bracket */
export const bays = 10
const rail = 0.655
/** a post turned on an axis of its own */
const post = (turn: number, radius: number, sides: number, profile: ReadonlyArray<Course>) => (detail: number): Array<Section> => {
  const rows = curve(profile, detail).map(([height, thick]) => {
    const center = at(height, radius, turn)
    const out = at(height, radius + 1, turn).sub(center)
    const aside = at(height, radius, turn, 1).sub(center)
    return circle(thick ? sides * detail : 1, around => center.clone().addScaledVector(out, thick * cos(around)).addScaledVector(aside, -thick * sin(around)))
  })
  // Closed at the top as well, if it doesn’t run out there.
  return [[at(profile[0][0], radius, turn)], ...rows, ...profile.at(-1)![1] ? [[at(profile.at(-1)![0], radius, turn)]] : []]
}

/** What stands on the tower: a gallery with its railing, and the room around the great light. */
export default class Lantern extends CarvedSegment {
  override apply() {
    this.gallery()
    this.railing()
    this.lens()
    this.roof()
  }

  /** The walk around the lantern room on ten brackets. */
  gallery() {
    const {carving} = this.mesh
    this.turned(40, [[3.16, 0.372], [3.215, 0.4], [3.25, 0.4], [3.44, 0.43], [3.487, 0.5], [3.5, 0.67], [3.532, 0.704], [3.572, 0.704], [floor, 0.68]], {
      crease: 40,
      cuts: [4],
    })
    for (let j = 0; j < bays; j++) {
      const turn = j * 360 / bays
      // Its underside swings out from the wall like a scroll.
      const under = [[0.35, 3.19], [0.42, 3.21], [0.47, 3.3], [0.51, 3.385], [0.575, 3.415], [0.62, 3.44], [0.64, 3.5]]
      carving.loft(detail => {
        const rows = curve(under, detail).map(([radius, low]) => [[-1, low], [1, low], [1, 3.52], [-1, 3.52]].map(([aside, height]) => at(height, radius, turn, aside * 0.036)))
        return [[middle(rows[0])], ...rows, [middle(rows.at(-1)!)]]
      })
    }
  }

  /** The great light: the drum of a Fresnel lens, whose prisms rise and sink around a belly of glass. */
  lens() {
    const prisms = samples(3, i => [[0.09 + 0.055 * i, 0.215 - 0.014 * i], [0.099 + 0.055 * i, 0.256 - 0.013 * i]])
    const glass = [
      ...prisms.toReversed().flatMap(prism => prism.toReversed().map(([up, radius]) => [4 - up, radius])),
      [3.94, 0.245],
      [4, 0.27],
      [4.06, 0.245],
      ...prisms.flat().map(([up, radius]) => [4 + up, radius]),
    ]
    this.turned(20, [[floor - 0.02, 0.46], [3.65, 0.455], [3.665, 0.44], [3.68, 0.2], [3.77, 0.16], ...glass, [4.24, 0.14], [4.37, 0.12]], {
      crease: 46,
      cuts: [4],
    })
  }

  /** An orb doesn’t fit between the two rails, so every bay is one piece to it. */
  railing() {
    const {carving} = this.mesh
    const steps = 3
    const ring = (height: number, thick: number, sides: number) => (detail: number) => circle(bays * steps * detail, turn => {
      return circle(sides * detail, around => at(height + thick * sin(around), rail - thick * cos(around), turn / degrees))
    })
    const rails = [ring(3.862, 0.018, 6), ring(3.735, 0.011, 5)]
    for (const build of rails) {
      carving.weave(build(carving.detail), {periodic: true})
    }
    const coarse = rails.map(build => build(1))
    for (let j = 0; j < bays; j++) {
      const build = post(j * 360 / bays, rail, 6, [[floor - 0.02, 0.026], [3.64, 0.018], [3.88, 0.018], [3.9, 0.034], [3.925, 0.034], [3.955, 0]])
      carving.loft(build)
      carving.collider(samples(steps + 1, i => (j * steps + i) % (bays * steps)).flatMap(i => coarse.flatMap(rows => rows[i])), 6e-4)
    }
  }

  roof() {
    const {carving} = this.mesh
    for (let j = 0; j < bays; j++) {
      carving.loft(post(j * 360 / bays, 0.405, 6, [[floor, 0.046], [3.705, 0.044], [3.725, 0.028], [4.245, 0.025], [4.275, 0.044], [4.36, 0.05]]))
    }
    this.turned(30, [[4.325, 0.44], [4.36, 0.475], [4.405, 0.545], [4.437, 0.552], [4.455, 0.49], [4.49, 0.425, 0.02], [4.6, 0.372, 0.028], [4.7, 0.278, 0.028], [4.785, 0.142, 0.022], [4.82, 0.085, 0.01]], {
      crease: 42,
      cuts: [5],
      ribs: bays,
    })
    this.turned(12, [[4.8, 0.07], [4.835, 0.105], [4.86, 0.105], [4.875, 0.06], [4.915, 0.088], [4.96, 0.088], [5, 0.045], [5.02, 0.024], [5.17, 0.004]])
  }

  /** Turns a profile on the axis of the tower. `ridge` lifts it on every rib. */
  turned(sides: number, profile: ReadonlyArray<ReadonlyArray<number>>, {crease, cuts, ribs = 0}: {
    crease?: number
    cuts?: Array<number>
    ribs?: number
  } = {}) {
    const {carving} = this.mesh
    carving.loft(detail => [
      [at(profile[0][0], 0, 0)],
      ...curve(profile, detail).map(([height, radius, ridge = 0]) => circle(sides * detail, turn => at(height, radius + ridge * ((1 + cos(turn * ribs)) / 2) ** 3, turn / degrees))),
      [at(profile.at(-1)![0], 0, 0)],
    ], cuts, false, crease)
  }
}
