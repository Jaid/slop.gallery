import type Carving from '../lib/Carving.ts'
import type {Section} from '../lib/sections.ts'

import {DEGREES_TO_RADIANS as degrees} from 'math'

import {between, circle, curve, middle, samples} from '../lib/sections.ts'
import {at, girth} from './tower.ts'

const {cos, sin, sqrt} = Math

type Opening = {
  /** how broad its architrave is */
  breadth: number
  /** how far its jambs and its leaf run on beneath the sill, into the stone they stand on */
  foot: number
  /** half as wide as the opening */
  half: number
  height: number
  /** how far up its jambs are straight, before its round head */
  rise: number
  turn: number
}

/** the little door in the lee of the tower, above the steps */
export const door = {
  breadth: 0.055,
  foot: 0.06,
  half: 0.14,
  height: 1.05,
  rise: 0.36,
  turn: 185,
}
/** a place before the wall, sideways and up from the middle of the sill */
const facing = ({height, turn}: Opening) => (x: number, y: number, depth: number) => at(height + y, girth(height + y) + depth, turn, x)
/** the architrave across, from the edge of the opening outward: outward in shares of its breadth, and how far it stands out */
const moulding = [[0, -0.06], [0, 0.03], [0.16, 0.046], [0.78, 0.046], [1, 0.028], [1, -0.06]]
/** Runs up one jamb, around the head and down the other. */
const architrave = (stone: Carving, opening: Opening) => {
  const {breadth, foot, half, rise} = opening
  const place = facing(opening)
  const turns = [0, 0, 30, 60, 90, 120, 150, 180, 180]
  stone.loft(detail => {
    const rows = samples((turns.length - 1) * detail + 1, i => {
      const step = i / detail
      const turn = between(turns, step) * degrees
      const up = between([-foot, rise, rise, rise, rise, rise, rise, rise, -foot], step)
      return curve(moulding, detail, {closed: true}).map(([out, depth]) => {
        const reach = half + out * breadth
        return place(-reach * cos(turn), up + reach * sin(turn), depth)
      })
    })
    return [[middle(rows[0])], ...rows, [middle(rows.at(-1)!)]]
  }, [], false, 38)
}
/** Fills the opening, built from left to right. `face` tells for places across, in shares of half its width, how far they stand out. Its edge runs on inside the architrave: both are round only at their own corners, so ending right at each other, they would leave gaps between them. */
const leaf = (stone: Carving, opening: Opening, face: ReadonlyArray<readonly [across: number, depth: number]>) => {
  const {breadth, foot, half, rise} = opening
  const place = facing(opening)
  const side = half + 0.4 * breadth
  const places = [-side, ...face.map(([share]) => share * half), side]
  const depths = [face[0][1], ...face.map(([, depth]) => depth), face.at(-1)![1]]
  stone.loft(detail => {
    const rows = samples((places.length - 1) * detail + 1, i => {
      const x = between(places, i / detail)
      const depth = between(depths, i / detail)
      const top = rise + sqrt((half + 0.6 * breadth) ** 2 - x ** 2)
      return [place(x, -foot, -0.06), place(x, -foot, depth), place(x, top, depth), place(x, top, -0.06)]
    })
    return [[middle(rows[0])], ...rows, [middle(rows.at(-1)!)]]
  }, [], false, 25)
}
/** what lies on the door or window, cut from its lower edge to its upper one, which are worn */
const across = (opening: Opening, x: number, [low, high]: readonly [number, number], depth: number, bevel: number): Section => {
  const place = facing(opening)
  return [place(x, low, -0.05), place(x, low, depth - bevel), place(x, low + bevel, depth), place(x, high - bevel, depth), place(x, high, depth - bevel), place(x, high, -0.05)]
}
/** A block with a worn edge that lies across the opening. */
const bar = (stone: Carving, opening: Opening, [left, right]: readonly [number, number], heights: readonly [number, number], depth: number, bevel = 0.006) => {
  stone.loft(() => {
    const rows = [left, right].map(x => across(opening, x, heights, depth, bevel))
    return [[middle(rows[0])], ...rows, [middle(rows[1])]]
  }, [], false, 38)
}
/** The strap of a hinge. It comes out of the jamb and holds all the planks together, the last one with the head of a spear: places in shares of half the width of the door and half as high as it is there. */
const strap = (stone: Carving, up: number) => {
  const outline = [[-1.15, 0.017], [0.64, 0.011], [0.74, 0.019], [0.92, 0.0035]]
  stone.loft(detail => {
    const rows = curve(outline, detail).map(([share, tall]) => across(door, share * door.half, [up - tall, up + tall], 0.024, 0.003))
    return [[middle(rows[0])], ...rows, [middle(rows.at(-1)!)]]
  }, [], false, 38)
}
const window = (stone: Carving, turn: number, height: number) => {
  const opening = {
    breadth: 0.04,
    foot: 0.02,
    half: 0.078,
    height,
    rise: 0.19,
    turn,
  }
  const pane = 0.008
  const mullion = 0.024
  architrave(stone, opening)
  leaf(stone, opening, [[-0.14, pane], [-0.12, mullion], [0.12, mullion], [0.14, pane]])
  bar(stone, opening, [-0.09, 0.09], [0.085, 0.103], mullion)
  bar(stone, opening, [-0.13, 0.13], [-0.045, 0], 0.062)
}
const entrance = (stone: Carving) => {
  const {half, rise} = door
  const place = facing(door)
  architrave(stone, door)
  const planks = 5
  const board = 0.014
  leaf(stone, door, samples(planks - 1, i => {
    const joint = 2 * (i + 1) / planks - 1
    return [[joint - 0.035, board], [joint, board - 0.009], [joint + 0.035, board]] as const
  }).flat())
  for (const up of [0.1, 0.32]) {
    strap(stone, up)
  }
  // a ring to pull it open, hung from an eye on the plank farthest from the hinges
  const pull = half * (1 - 1 / planks)
  stone.weave(circle(10 * stone.detail, turn => circle(5 * stone.detail, around => {
    const reach = 0.017 + 0.0045 * cos(around)
    return place(pull + reach * sin(turn), 0.205 + reach * cos(turn), board + 0.004 + 0.0045 * sin(around))
  })), {periodic: true})
  const eye = [pull - 0.007, pull + 0.007].map(x => across(door, x, [0.2155, 0.2285], 0.027, 0.003))
  stone.weave([[middle(eye[0])], ...eye, [middle(eye[1])]], {crease: 38})
  // The keystone stands proud of the architrave.
  const [low, high] = [rise + half - 0.012, rise + half + 0.085]
  stone.loft(() => {
    const rows = [[-0.06, 0.8], [0.05, 0.8], [0.062, 0.6]].map(([depth, wide]) => [[-1, low], [1, low], [1.55, high], [-1.55, high]].map(([x, y]) => place(x * 0.036 * wide / 0.8, y + (0.8 - wide) * (y === low ? 0.05 : -0.05), depth)))
    return [[middle(rows[0])], ...rows, [middle(rows[2])]]
  }, [], false, 38)
}

/** The door and six windows. Their frames stand before the wall, so its joints end at them. Whatever is thrown at one only meets its frame. */
export const openings = (stone: Carving) => {
  stone.unite(() => entrance(stone))
  for (const [turn, height] of [[-30, 1.78], [-104, 1.66], [98, 1.9], [207, 2.24], [-98, 2.52], [104, 2.4]]) {
    stone.unite(() => window(stone, turn, height))
  }
}
