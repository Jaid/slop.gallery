import type {Point} from '../lib/SquaredPaper.ts'
import type {Dyes} from './motifs.ts'

import hsl from 'okhsl'

import lodgeInterior from '#src/lib/gallery/lodgeInterior/layout.ts'

import {dyes} from '../lib/palette.ts'
import SquaredPaper, {place, symmetrical} from '../lib/SquaredPaper.ts'
import {flowerBud, leaf, palmette, rosette} from './motifs.ts'

const {size: [width, depth]} = lodgeInterior.rug
/** how wide a knot is, in meters */
export const knot = 0.004
/** knots from the middle of the carpet to its ends and to its sides */
export const columns = Math.round(width / 2 / knot)
export const rows = Math.round(depth / 2 / knot)

const {charcoal, cream, madder, ochre, rust} = dyes
const indigo = hsl.integer(255, 52, 17)
const sky = hsl.integer(232, 30, 46)
const moss = hsl.integer(130, 32, 34)
const apricot = hsl.integer(52, 62, 58)
/** the knots from the edge at which each part of the border begins */
const border = {
  outerGuard: 6,
  main: 22,
  innerGuard: 72,
  field: 86,
} as const
/** from the middle of the carpet to the field’s edges */
const endX = columns - border.field
const endZ = rows - border.field
const right = Math.PI / 2

/** A quarter of a village carpet in the manner of Heriz: angular, as its weavers turned the curves of city carpets into steps they could count. */
export default function drawHeriz() {
  const paper = new SquaredPaper(columns, rows, charcoal)
  drawField(paper)
  drawBorders(paper)
  return paper
}

/** How far a place lies out in a star of lobes round `center`, 1 on its outline: eight broad lobes with a notch in every one, cut off along the axes. */
const lobed = (x: number, z: number, [reachX, reachZ]: Point) => {
  const angle = Math.atan2(z / reachZ, x / reachX)
  const broad = Math.abs(Math.cos(angle * 4))
  const narrow = Math.abs(Math.cos(angle * 8))
  return Math.hypot(x / reachX, z / reachZ) / (0.8 + 0.14 * broad + 0.06 * narrow)
}
/** Cuts the corners of a path off, `cut` squares before and after each, the way a stem turns in knots. */
const chamfered = (path: ReadonlyArray<Point>, cut: number) => path.flatMap((corner, index): Array<Point> => {
  const [before, after] = [path[index - 1], path[index + 1]] as ReadonlyArray<Point | undefined>
  if (!before || !after) {
    return [corner]
  }
  return [before, after].map(([x, z]): Point => {
    const length = Math.hypot(x - corner[0], z - corner[1])
    const share = Math.min(0.5, cut / length)
    return [corner[0] + (x - corner[0]) * share, corner[1] + (z - corner[1]) * share]
  })
})
type Side = {
  /** from the middle of the side to the middle of the corner */
  length: number
  /** which way outward is */
  outward: number
  /** a place along the side and across it, outward */
  put: (along: number, across: number) => Point
}
function drawField(paper: SquaredPaper) {
  paper.rectangle([-1, -1], [endX, endZ], rust)
  // The corners take up the medallion’s lobes in cream.
  const corner = (reach: number) => (x: number, z: number) => lobed(endX - x, endZ - z, [180, 138]) < reach
  paper.steps(6, corner(1.03), ochre, charcoal, 2)
  paper.steps(6, corner(0.98), cream, charcoal, 1)
  const spray: ReadonlyArray<Point> = [[endX - 138, endZ - 17], [endX - 92, endZ - 17], [endX - 48, endZ - 40], [endX - 20, endZ - 66], [endX - 20, endZ - 102]]
  paper.stroke(chamfered(spray, 9), 4, moss)
  paper.stroke([[endX - 48, endZ - 40], [endX - 13, endZ - 13]], 4, moss)
  leaf(paper, [endX - 76, endZ - 26], 0.9, 0.95, Math.PI + 0.5, [charcoal, sky, cream])
  leaf(paper, [endX - 30, endZ - 58], 0.9, -0.95, -right - 0.5, [charcoal, sky, cream])
  rosette(paper, [endX - 48, endZ - 40], 2.2, [charcoal, rust, ochre, indigo])
  rosette(paper, [endX - 132, endZ - 17], 1.05, [charcoal, rust, cream, ochre])
  rosette(paper, [endX - 20, endZ - 100], 1.05, [charcoal, rust, cream, ochre])
  rosette(paper, [endX - 14, endZ - 14], 0.85, [charcoal, rust, cream, ochre])
  // One bold stem runs all the way round the medallion, across both axes, with shoots on either side.
  const stem = chamfered([[312, -2], [312, 40], [262, 40], [262, 84], [214, 84], [214, 124], [170, 124], [170, 166], [116, 166], [116, 204], [80, 204], [54, 218], [-2, 218]], 14)
  for (const [weight, dye] of [[9, charcoal], [5.6, ochre]]) {
    paper.stroke(stem, weight, dye)
    paper.stroke([[312, 27], [342, 27]], weight, dye)
    paper.stroke([[262, 62], [236, 62]], weight, dye)
  }
  leaf(paper, [305, 33], 0.95, 1, 1.05, [charcoal, sky, cream])
  leaf(paper, [255, 77], 0.9, 0.9, 0.5, [charcoal, moss, cream])
  leaf(paper, [163, 159], 0.7, -0.8, 0.9, [charcoal, moss, cream])
  leaf(paper, [112, 206], 0.95, 0.95, 0.1, [charcoal, sky, cream])
  leaf(paper, [84, 203], 0.95, 0.9, Math.PI + 0.3, [charcoal, moss, cream])
  palmette(paper, [262, 62], 1.1, 0, [charcoal, cream, indigo, ochre])
  palmette(paper, [146, 166], 1.1, right, [charcoal, cream, indigo, ochre])
  rosette(paper, [214, 122], 1.4, [charcoal, cream, madder, ochre])
  rosette(paper, [342, 27], 1.05, [charcoal, cream, madder, ochre])
  rosette(paper, [236, 62], 0.95, [charcoal, cream, madder, ochre])
  rosette(paper, [114, 204], 1.1, [charcoal, cream, madder, ochre])
  drawMedallion(paper)
}
/** Covers the inside of a lobed star round the middle of the carpet. */
const star = (reachX: number, reachZ: number) => (x: number, z: number) => lobed(x, z, [reachX, reachZ]) < 1
function drawMedallion(paper: SquaredPaper) {
  // A palmette on a stout neck at both ends.
  paper.stroke([[214, 0], [262, 0]], 14, charcoal)
  paper.stroke([[214, 0], [262, 0]], 10, ochre)
  palmette(paper, [268, 0], 1.6, 0, [charcoal, cream, indigo, ochre])
  flowerBud(paper, [318, 0], 1.7, 0, [charcoal, cream])
  paper.stroke([[0, 170], [0, 198]], 14, charcoal)
  paper.stroke([[0, 170], [0, 198]], 10, ochre)
  palmette(paper, [0, 203], 1.25, right, [charcoal, cream, indigo, ochre])
  paper.steps(6, star(226, 180), ochre, charcoal, 2)
  paper.steps(6, star(215, 170), indigo, charcoal, 1)
  // Flowers ride in the indigo round a cream star, joined by a stem of their own.
  paper.stroke(chamfered([[180, -2], [176, 44], [134, 92], [62, 130], [-2, 140]], 12), 4.4, sky)
  for (const [x, z, angle] of [[177, 0, 0], [0, 139, right]] as const) {
    palmette(paper, [x, z], 0.98, angle, [cream, rust, ochre, charcoal])
  }
  rosette(paper, [134, 92], 1.75, [cream, ochre, rust, cream])
  for (const [x, z] of [[170, 44], [64, 128]] as const) {
    rosette(paper, [x, z], 0.95, [cream, apricot, madder, cream])
  }
  paper.steps(4, star(148, 112), cream, charcoal, 2)
  paper.steps(4, star(136, 101), rust, ochre, 2)
  for (const [x, z, angle] of [[103, 0, 0], [0, 73, right]] as const) {
    palmette(paper, [x, z], 0.74, angle, [charcoal, cream, indigo, ochre])
  }
  rosette(paper, [76, 50], 1.1, [charcoal, sky, indigo, cream])
  flowerBud(paper, [102, 27], 1, 0.9, [charcoal, ochre])
  flowerBud(paper, [36, 71], 1, 0.5, [charcoal, ochre])
  paper.steps(4, star(76, 56), indigo, cream, 2)
  // The heart: a great rosette whose petals step out in knots.
  const petal = symmetrical([[10, 0], [10, 5], [18, 5], [18, 10], [32, 10], [32, 6], [40, 6], [40, 0]])
  for (let index = 0; index < 8; index++) {
    const outline = place(petal, [0, 0], index % 2 ? 1 : 1.1, index * Math.PI / 4).map(([x, z]): Point => [x * 1.34, z * 1.04])
    paper.outlined(outline, index % 2 ? sky : ochre, charcoal, 1.4)
  }
  rosette(paper, [0, 0], 1.7, [charcoal, cream, madder, ochre])
}
/** The two sides a quarter of a band has round its middle line. */
const sidesOf = (from: number, to: number): ReadonlyArray<Side> => {
  const middle = (from + to) / 2
  return [
    {
      length: columns - middle,
      put: (along, across) => [along, rows - middle + across],
      outward: right,
    },
    {
      length: rows - middle,
      put: (along, across) => [columns - middle + across, along],
      outward: 0,
    },
  ]
}
function drawBorders(paper: SquaredPaper) {
  /** a frame of squares from `from` to `to` from the edge */
  const frame = (from: number, to: number, dye: number) => {
    paper.rectangle([-1, rows - to], [columns - from, rows - from], dye)
    paper.rectangle([columns - to, -1], [columns - from, rows - from], dye)
  }
  const {field, innerGuard, main, outerGuard} = border
  frame(0, field, charcoal)
  frame(0, outerGuard - 3, madder)
  frame(outerGuard - 2, outerGuard, ochre)
  frame(outerGuard + 1, main - 3, madder)
  frame(main - 2, main - 1, cream)
  frame(main, innerGuard, indigo)
  frame(innerGuard + 1, innerGuard + 3, cream)
  frame(innerGuard + 4, field - 2, ochre)
  // Teeth in cream bite into the outer guard from both sides in turn.
  for (const {length, put} of sidesOf(outerGuard + 1, main - 3)) {
    // An even number of turns, so both sides run into the corner on its diagonal from outside.
    const count = Math.round(length / 18) * 2
    const pitch = length / count
    const zigzag = Array.from({length: count + 1}, (_, index) => put(index * pitch, index % 2 ? 3.6 : -3.6))
    paper.stroke(zigzag, 2.6, cream)
  }
  // A bead on every turn of the inner guard.
  for (const {length, put} of sidesOf(innerGuard + 4, field - 2)) {
    const count = Math.round(length / 15)
    const pitch = length / count
    for (let index = 0; index <= count; index++) {
      paper.outlined(place([[4, 0], [0, 3], [-4, 0], [0, -3]], put(index * pitch, 0)), index % 2 ? madder : indigo, charcoal, 0.8)
      if (index < count) {
        paper.disc(put((index + 0.5) * pitch, 0), 1.1, charcoal)
      }
    }
  }
  for (const side of sidesOf(main, innerGuard)) {
    drawVine(paper, side)
  }
}
/** Palmettes look in and out by turns along an angular vine with a sawn leaf on either side, and a rosette turns every corner. */
function drawVine(paper: SquaredPaper, {length, outward, put}: Side) {
  const turtle: Dyes = [charcoal, rust, cream, indigo]
  const pale: Dyes = [charcoal, cream, rust, ochre]
  // An even number of them, so the middle of the side and the corner both take a rosette.
  const count = Math.round(length / 116) * 2
  const pitch = length / count
  const vine: Array<Point> = []
  for (let index = 0; index <= count; index++) {
    const swing = index % 2 ? 12 : -12
    vine.push(put(Math.max(0, index - 0.3) * pitch, swing), put(Math.min(count, index + 0.3) * pitch, swing))
  }
  paper.stroke(vine, 3.8, ochre)
  // A leaf shoots out on either side wherever the vine crosses the band.
  for (let index = 0; index < count; index++) {
    const middle = put((index + 0.5) * pitch, 0)
    for (const way of [-1, 1]) {
      const [x, z] = put((index + 0.5) * pitch + way * 11, (index % 2 ? 16 : -16) * way)
      leaf(paper, middle, 0.46, 0.55, Math.atan2(z - middle[1], x - middle[0]), [charcoal, way > 0 ? sky : moss, cream])
    }
  }
  for (let index = 0; index <= count; index++) {
    const at = index * pitch
    if (index % 2) {
      const isInward = index % 4 === 1
      palmette(paper, put(at, isInward ? 5 : -5), 1.02, isInward ? outward + Math.PI : outward, isInward ? turtle : pale)
    } else {
      const isCorner = index === count
      rosette(paper, put(at, 0), isCorner ? 1.95 : 1.55, isCorner ? [charcoal, cream, rust, ochre] : [charcoal, ochre, madder, cream])
    }
  }
}
