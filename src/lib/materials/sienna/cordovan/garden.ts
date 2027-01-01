import type {Dyes} from '#src/rooms/sienna/carpet/Flora.ts'

import Flora from '#src/rooms/sienna/carpet/Flora.ts'

/** the texels of a hide’s right half, whose mirror image is the left one */
export const [width, height] = [704, 2024]
/** what those show, in the unit of the drawing */
const [half, full] = [421, 1210]
const level = (raised: number, leaf: number) => `rgb(${Math.round(raised * 255)} ${Math.round(leaf * 255)} 0)`
/** The garden as the goldsmith sees it: how far everything is raised in red and how much bare leaf shows through its glaze in green. */
export const plate: Dyes = {
  blue: level(0, 0),
  ink: level(0.16, 0),
  plum: level(0.3, 0.12),
  red: level(0.46, 0.34),
  lapis: level(0.5, 0.3),
  jade: level(0.56, 0.36),
  coral: level(0.6, 0.4),
  sky: level(0.64, 0.36),
  sage: level(0.66, 0.5),
  pink: level(0.72, 0.42),
  flax: level(0.82, 0.6),
  pearl: level(0.9, 0.6),
  straw: level(0.92, 0.95),
  honey: level(1, 1),
}

/**
 * Draws a hide in the given dyes, row by row up from its foot, wherever the sheet can see it.
 *
 * Half a repeat grows round a palmette on the axis: a vine leaves it to either side and rolls up round a rose. Every other axis carries the same half a repeat higher, in other dyes.
 */
export default function garden(dyes: Dyes) {
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d', {willReadFrequently: true})!
  ctx.fillStyle = dyes.blue
  ctx.fillRect(0, 0, width, height)
  // v counts up from the foot of the hide, the drawing down from its top.
  ctx.translate(0, height)
  ctx.scale(width / half, -height / full)
  const flora = new Flora(ctx, dyes, true)
  // One kind after the other over the whole hide, so no vine runs over a neighbor’s flower.
  for (const grow of [stems, roses, palmettes]) {
    for (const column of [0, 1]) {
      for (const row of [0, 1, 2]) {
        flora.place(column * half, (row + (column ? 0.28 : 0.78)) * full, () => grow(flora, column === 1))
      }
    }
  }
  return ctx.getImageData(0, 0, width, height).data
}
function bothSides(f: Flora, side: () => void) {
  side()
  f.place(0, 0, side, 0, -1, 1)
}
function stems(f: Flora) {
  const {coral, honey, jade, lapis, sage} = f.dyes
  bothSides(f, () => {
    f.vine('M396 -310C400 -420 330 -560 236 -590C150 -616 92 -566 96 -500', sage, 7)
    f.vine('M214 -72C150 -10 92 60 22 110', sage, 7)
    f.vine('M0 0C190 -40 400 -120 396 -310C392 -470 232 -520 130 -448C44 -384 62 -238 172 -226C254 -220 284 -310 214 -342', honey, 12)
    f.saz(326, -128, 24, 0.98, 1, lapis)
    f.saz(384, -392, -50, 0.92, -1, jade)
    f.saz(206, -494, -104, 0.9, 1, coral)
    f.saz(232, -62, 124, 0.84, -1, jade)
    for (const [x, y, angle, size] of [[126, -30, 60, 0.9], [262, -76, 12, 0.95], [392, -262, -24, 0.9], [92, -420, -150, 0.85], [84, -290, 110, 0.9], [150, -42, 150, 0.8], [334, -540, -40, 0.8]]) {
      f.leaf(x, y, angle, size)
    }
  })
  f.vine('M0 -150V-470', honey, 8)
  for (const [y, size] of [[-256, 0.84], [-334, 0.74], [-406, 0.64]]) {
    f.leaf(0, y, 52, size, jade)
    f.leaf(0, y, -66, size, jade)
  }
}
function roses(f: Flora, odd: boolean) {
  const {blue, coral, flax, pink, plum, red, sky} = f.dyes
  bothSides(f, () => {
    f.rose(196, -332, 122, odd ? sky : flax, odd ? plum : red, 12)
    f.rose(330, -470, 52, odd ? pink : sky, odd ? plum : blue, 8)
    f.rose(306, -92, 46, odd ? flax : pink, coral, 6)
    f.rose(104, -566, 36, pink, plum, 6)
  })
  f.rose(0, -486, 66, odd ? flax : pink, odd ? coral : blue)
}
/** They stand upright and alone on the axes, as two leaning together would look back at one like a pair of eyes. */
function palmettes(f: Flora, odd: boolean) {
  const {blue, coral, jade, plum} = f.dyes
  f.lotus(0, 0, 0, 1.2, odd ? jade : coral, odd ? plum : blue)
}
