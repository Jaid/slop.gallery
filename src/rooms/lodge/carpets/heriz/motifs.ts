import type {Point} from '../lib/SquaredPaper.ts'
import type SquaredPaper from '../lib/SquaredPaper.ts'

import {place, symmetrical} from '../lib/SquaredPaper.ts'

/** dyes from the outside of a motif to its heart */
export type Dyes = readonly [line: number, petals: number, band: number, heart: number]

const fan = symmetrical([[-9, 0], [-9, 6], [-4, 6], [-4, 13], [1, 13], [1, 18], [8, 18], [8, 13], [13, 13], [13, 9], [18, 9], [18, 4], [23, 4], [23, 0]])
const innerFan = symmetrical([[-5, 0], [-5, 4], [0, 4], [0, 9], [3, 9], [3, 12], [7, 12], [7, 8], [11, 8], [11, 4], [16, 4], [16, 0]])
const heart = symmetrical([[-2, 0], [2, 5], [7, 5], [11, 0]])
const calyx = symmetrical([[-15, 0], [-15, 3], [-12, 3], [-12, 11], [-8, 11], [-8, 6], [-5, 6], [-5, 0]])
/** sawn along its back, as the knots turn a curved leaf */
const sawn: ReadonlyArray<Point> = [[0, 0], [5, 6], [9, 5], [11, 10], [16, 8], [18, 13], [24, 10], [26, 14], [33, 10], [35, 12], [43, 5], [50, -2], [41, -1], [30, 1], [18, 0], [8, -3]]
const vein: ReadonlyArray<Point> = [[5, 1], [18, 4], [31, 5], [42, 2]]
const bud = symmetrical([[-5, 0], [-2, 5], [4, 5], [4, 2], [9, 0]])
const octagon: ReadonlyArray<Point> = [[10, -4.2], [10, 4.2], [4.2, 10], [-4.2, 10], [-10, 4.2], [-10, -4.2], [-4.2, -10], [4.2, -10]]
const petal = symmetrical([[2, 0], [6, 3.6], [10, 3.2], [12, 0]])

/** A palmette as it is counted in the villages: a stepped fan over a calyx, blooming along `angle`. */
export function palmette(paper: SquaredPaper, at: Point, scale: number, angle: number, [line, petals, band, core]: Dyes) {
  paper.outlined(place(calyx, at, scale, angle), core, line, 1.2)
  paper.outlined(place(fan, at, scale, angle), petals, line, 1.5)
  paper.outlined(place(innerFan, at, scale, angle), band, line, 0.8)
  paper.polygon(place(heart, at, scale, angle), core)
}

/** A rosette of eight petals round an eye. */
export function rosette(paper: SquaredPaper, at: Point, scale: number, [line, petals, band, eye]: Dyes) {
  paper.outlined(place(octagon, at, scale), band, line, 1.5)
  for (let index = 0; index < 8; index++) {
    paper.polygon(place(petal, at, scale * 0.78, index * Math.PI / 4), petals)
  }
  paper.disc(at, 3.4 * scale, line)
  paper.disc(at, 2.3 * scale, eye)
}

/** A long leaf with a sawn back, which curls the other way for a negative `height`. */
export function leaf(paper: SquaredPaper, at: Point, length: number, height: number, angle: number, [line, blade, rib]: readonly [line: number, blade: number, rib: number]) {
  const shape = (points: ReadonlyArray<Point>) => place(points.map(([x, z]): Point => [x * length, z * height]), at, 1, angle)
  paper.outlined(shape(sawn), blade, line, 1.2)
  paper.stroke(shape(vein), 1.6, rib)
}

export function flowerBud(paper: SquaredPaper, at: Point, scale: number, angle: number, [line, dye]: readonly [line: number, dye: number]) {
  paper.outlined(place(bud, at, scale, angle), dye, line, 1)
}
