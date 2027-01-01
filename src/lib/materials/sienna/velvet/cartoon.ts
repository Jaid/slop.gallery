import type {Curve} from '../ornament/Stencil.ts'
import type Stencil from '../ornament/Stencil.ts'

/** half the width and the whole height of the repeat in the unit it is drawn in, the spans of the die */
export const [half, full] = [589.5, 1815]

/** The two things the velvet is woven of besides its satin ground, each on a sheet of its own. */
export type Cloth = {
  gold: Stencil
  pile: Stencil
}
type Point = readonly [x: number, y: number]

/** A closed shape mirrored about its axis, from its foot up the right side to its tip by quadratic and cubic Béziers, each its control points and its end. */
function symmetric(foot: number, segments: ReadonlyArray<ReadonlyArray<Point>>) {
  const draw = (points: ReadonlyArray<Point>) => `${points.length === 2 ? 'Q' : 'C'}${points.map(point => point.join(' ')).join(' ')}`
  const starts: Array<Point> = [[0, foot], ...segments.map(points => points.at(-1)!)]
  const back = segments.map((points, i) => [...points.slice(0, -1).toReversed(), starts[i]].map(([x, y]): Point => [-x, y])).toReversed()
  return `M0 ${foot}${[...segments, ...back].map(draw).join('')}Z`
}
/** A leaf with pointed, upturned lobes: its foot, the tip of each lobe with the notch over it, and its own tip. */
function thistle(foot: number, lobes: ReadonlyArray<readonly [tip: Point, notch: Point]>, tip: number) {
  let from: Point = [0, foot]
  const bend = (to: Point, along: number, out: number): ReadonlyArray<Point> => {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
    const control: Point = [from[0] + dx * along + dy * out, from[1] + dy * along - dx * out]
    from = to
    return [control, to]
  }
  const sides = lobes.flatMap(([end, notch]) => [bend(end, 0.56, 0.3), bend(notch, 0.5, -0.24)])
  return symmetric(foot, [...sides, bend([0, tip], 0.5, 0.16)])
}
const leaf = thistle(-440, [
  [[98, -404], [72, -350]],
  [[170, -340], [128, -296]],
  [[262, -268], [200, -222]],
  [[322, -150], [246, -118]],
  [[346, -14], [262, 8]],
  [[330, 120], [244, 112]],
  [[282, 240], [202, 206]],
  [[206, 342], [140, 290]],
  [[120, 424], [78, 356]],
], 511)
/** the leaf’s heart, where the satin shows round the thistle’s head */
const heart = symmetric(-300, [
  [[70, -296], [140, -250], [164, -180]],
  [[184, -122], [196, -70], [190, -10]],
  [[184, 50], [174, 132], [146, 190]],
  [[120, 244], [84, 314], [0, 352]],
])
/** a trunk of the net from one knot to the next, and both it takes until it is back over the first */
const rise: Curve = [0, 0, 0, 520, half, 387.5, half, full / 2]
const trunk = `M0 0C0 520 ${half} 387.5 ${half} ${full / 2}C${half} ${full - 387.5} 0 ${full - 520} 0 ${full}`
/** the stem of each thistle, from the fork of the trunks under it */
const stem = `M0 ${-full / 2}V-430`
/** Draws the repeat on both sheets, everywhere the die can see. */
export default function cartoon(cloth: Cloth) {
  growth(cloth)
  beading(cloth)
  knots(cloth)
  meshes(cloth, () => bloom(cloth))
}
function place({gold, pile}: Cloth, x: number, y: number, draw: () => void, sx = 1) {
  pile.place(x, y, () => gold.place(x, y, draw, 0, sx, 1), 0, sx, 1)
}
function both(cloth: Cloth, draw: () => void) {
  draw()
  place(cloth, 0, 0, draw, -1)
}
/** Draws every trunk the die can see. */
function trunks(cloth: Cloth, draw: () => void) {
  for (const column of [0, 2]) {
    for (const row of [-1, 0, 1]) {
      place(cloth, column * half, row * full, () => both(cloth, draw))
    }
  }
}
/** Draws something in the middle of every mesh the die can see. */
function meshes(cloth: Cloth, draw: () => void) {
  for (const [x, y] of [[0, full / 2], [half, 0], [half, full]]) {
    place(cloth, x, y, draw)
  }
}
/** Lays a piece of pile with a gold cord round it over whatever is there, a narrow strip of satin apart from it. */
function corded({gold, pile}: Cloth, path: string, cord: number, gap = 6) {
  for (const sheet of [pile, gold]) {
    sheet.cut(path, (cord + gap) * 2)
    sheet.cutout(path)
  }
  pile.fill(path)
  gold.line(path, cord)
}
/** Everything that grows, in one piece: leaves behind, then the trunks, the stems and the thistles, whose cords run into each other instead of crossing. */
function growth(cloth: Cloth) {
  const {gold, pile} = cloth
  meshes(cloth, () => both(cloth, () => {
    corded(cloth, 'M-20 -690C26 -566 130 -484 250 -400C322 -352 384 -314 414 -258C356 -292 300 -332 232 -368C150 -410 40 -478 -20 -610Z', 6)
    pile.cut('M26 -574Q96 -480 226 -396Q310 -342 372 -294', 5)
    corded(cloth, 'M580 20C526 130 474 212 428 262C382 312 332 350 262 392C300 340 338 298 368 238C398 176 470 90 580 -10Z', 6)
    pile.cut('M520 92Q450 190 404 244Q360 300 312 344', 5)
    corded(cloth, 'M580 -30C530 -116 486 -178 436 -230C436 -160 486 -70 580 0Z', 6)
    pile.cut('M526 -78Q484 -140 456 -186', 5)
  }))
  const cutting = (sheet: Stencil, net: number, stalk: number, rim: number) => {
    trunks(cloth, () => sheet.cut(trunk, net))
    meshes(cloth, () => {
      sheet.cut(stem, stalk)
      if (rim) {
        sheet.cut(leaf, rim)
      }
      sheet.cutout(leaf)
    })
  }
  const laying = (sheet: Stencil, net: number, stalk: number, rim: number) => {
    trunks(cloth, () => sheet.line(trunk, net))
    meshes(cloth, () => {
      sheet.line(stem, stalk)
      if (rim) {
        sheet.line(leaf, rim)
      }
      sheet.fill(leaf)
    })
  }
  cutting(pile, 84, 44, 24)
  cutting(gold, 84, 44, 24)
  laying(gold, 80, 40, 16)
  cutting(gold, 65, 25, 0)
  laying(pile, 63, 23, 0)
}
/** A string of almonds and pearls down the middle of each trunk, tapering toward the knots. */
function beading(cloth: Cloth) {
  const {gold} = cloth
  const [x0, y0, x1, y1, x2, y2, x3, y3] = rise
  const beads = 18
  trunks(cloth, () => {
    for (let i = 0; i <= beads; i++) {
      const t = 0.17 + 0.66 * i / beads
      const r = 1 - t
      const x = r ** 3 * x0 + 3 * r * r * t * x1 + 3 * r * t * t * x2 + t ** 3 * x3
      const y = r ** 3 * y0 + 3 * r * r * t * y1 + 3 * r * t * t * y2 + t ** 3 * y3
      const dx = r * r * (x1 - x0) + 2 * r * t * (x2 - x1) + t * t * (x3 - x2)
      const dy = r * r * (y1 - y0) + 2 * r * t * (y2 - y1) + t * t * (y3 - y2)
      const size = 0.7 + 0.3 * Math.sin(Math.PI * i / beads)
      const [long, wide] = i % 2 ? [15 * size, 7 * size] : [5.5 * size, 5.5 * size]
      const angle = Math.atan2(dy, dx) * 180 / Math.PI
      gold.dot(x, y, long, wide, angle)
      gold.dot(x, full - y, long, wide, -angle)
    }
  })
}
/** The knots that tie the trunks: a rosette in a collar. */
function knots(cloth: Cloth) {
  const {gold, pile} = cloth
  for (const [x, y] of [[0, 0], [0, full], [half, full / 2]]) {
    place(cloth, x, y, () => {
      for (const sheet of [pile, gold]) {
        sheet.drill(0, 0, 79, 63)
      }
      pile.dot(0, 0, 61, 46)
      gold.dot(0, 0, 76, 60)
      gold.drill(0, 0, 64, 49)
      for (let i = 0; i < 8; i++) {
        gold.place(0, 0, () => gold.fill('M0 13C13 20 14 32 0 42C-14 32 -13 20 0 13Z'), i * 45, 1.24, 1)
      }
      gold.dot(0, 0, 9)
    })
  }
}
/** What each thistle leaf holds: its veins and, in the satin of its heart, a flower. */
function bloom(cloth: Cloth) {
  const {gold, pile} = cloth
  both(cloth, () => {
    for (const vein of ['M94 -306Q118 -330 146 -330', 'M160 -228Q196 -262 236 -262', 'M198 -124Q250 -166 294 -158', 'M210 -46Q280 -52 320 -32', 'M208 44Q276 60 306 92', 'M180 136Q236 166 262 206', 'M132 222Q174 258 190 306', 'M76 306Q106 344 110 388']) {
      pile.cut(vein, 6)
    }
    for (const [x, y] of [[186, -198], [223, -98], [235, 12], [215, 112], [168, 200], [48, 354]]) {
      gold.dot(x, y, 7)
    }
  })
  pile.cut('M0 -424V-318M0 372V466', 6)
  pile.cutout(heart)
  gold.line(heart, 7)
  flower(cloth)
  for (const [y, size] of [[558, 12], [596, 9], [625, 6.5]]) {
    gold.dot(0, y, size)
  }
}
/** The thistle’s head: a brush of crimson pile under gold threads, flaring out of a cup of pointed bracts. */
function flower({gold, pile}: Cloth) {
  const brush = 'M-34 66C-50 116 -84 166 -118 204L-98 212L-96 238L-72 234L-62 262L-38 250L-20 278L0 260L20 278L38 250L62 262L72 234L96 238L98 212L118 204C84 166 50 116 34 66Z'
  pile.fill(brush)
  gold.line(brush, 5)
  for (let i = -6; i <= 6; i++) {
    gold.brush([i * 3, 66, i * 5, 116, i * 9, 168, i * 14.6, 234 - i * i * 1.5], [4, 5.6, 3])
    gold.dot(i * 14.6, 236 - i * i * 1.5, 5)
  }
  // the stalk, with a small leaf to either side
  gold.both(() => gold.line('M7 -290V-180', 5))
  pile.line('M0 -292V-180', 9)
  for (const side of [1, -1]) {
    pile.place(0, 0, () => pile.fill('M7 -270C46 -268 96 -238 122 -166C86 -176 34 -198 7 -232Z'), 0, side, 1)
    gold.place(0, 0, () => gold.line('M7 -270C46 -268 96 -238 122 -166C86 -176 34 -198 7 -232', 5), 0, side, 1)
  }
  const cup = 'M0 -184C66 -182 92 -136 88 -80C84 -30 58 22 38 62H-38C-58 22 -84 -30 -88 -80C-92 -136 -66 -182 0 -184Z'
  pile.cut(cup, 8)
  pile.cutout(cup)
  gold.cut(cup, 10)
  gold.cutout(cup)
  gold.fill(cup)
  for (const [y, spread, count] of [[28, 21, 3], [-4, 27, 4], [-40, 33, 5], [-80, 37, 4], [-120, 34, 5], [-158, 28, 4]]) {
    for (let n = 0; n < count; n++) {
      const i = n - (count - 1) / 2
      gold.place(i * spread, y, () => {
        gold.over('M-19 -22C-25 8 -9 28 0 58C9 28 25 8 19 -22Z', 6)
        gold.cut('M0 -12V26', 5)
      }, -i * 16)
    }
  }
}
