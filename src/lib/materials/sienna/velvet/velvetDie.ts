import {byte} from '../../vesper/packSlopes.ts'
import {corniceFoot, halfWidth, railTop} from '../field.ts'
import Stencil from '../ornament/Stencil.ts'
import cartoon, {full, half} from './cartoon.ts'

/** the texels of the die: half a repeat, whose mirror image is the other one */
export const [width, height] = [584, 1840]
/** half the width and the whole height of the repeat, in meters: sixteen halves run from the middle of a main wall to its corner, eight in the vestibule, and six rows of thistles stand whole between the galloons along the chair rail and the cornice */
export const [halfRepeat, repeatHeight] = [halfWidth / 16, (corniceFoot - railTop) / 3.134]
/** how far the distances reach either way, in meters */
export const reach = 0.0026

/** The velvet’s pattern: the slopes of its relief in red and green, how far it is to the edge of the gold in blue and how far to that of the pile in alpha. */
export default function velvetDie() {
  const sheet = () => new Stencil({
    width,
    height,
    spanX: half,
    spanY: full,
  })
  const pile = sheet()
  const gold = sheet()
  cartoon({
    pile,
    gold,
  })
  const pileField = pile.read()
  const goldField = gold.read()
  // in millimeters, and as good as square
  const texel = halfRepeat / width * 1000
  const round = (distance: number, over: number) => {
    const t = Math.min(1, Math.max(0, distance * texel / over))
    return Math.sqrt(1 - (1 - t) ** 2)
  }
  // In millimeters: the pile rolls over at its edges, the gold is a low pad of its own.
  const relief = pileField.map((distance, i) => round(distance + 1, 4.4) * 1.6 + round(goldField[i], 2.4) * 1.5)
  const pixels = new Uint8Array(width * height * 4)
  for (let i = 0; i < relief.length; i++) {
    const x = i % width
    const along = relief[x === width - 1 ? i : i + 1] - relief[x === 0 ? i : i - 1]
    const up = relief[(i + width) % relief.length] - relief[(i + relief.length - width) % relief.length]
    pixels[i * 4] = byte(128 + along / texel * 63.5)
    pixels[i * 4 + 1] = byte(128 + up / texel * 63.5)
    pixels[i * 4 + 2] = byte(128 + goldField[i] * texel / 1000 / reach * 127)
    pixels[i * 4 + 3] = byte(128 + pileField[i] * texel / 1000 / reach * 127)
  }
  return pixels
}
