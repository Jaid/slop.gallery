import {damaskRepeat} from '../../damask/motif.ts'
import {byte} from '../../vesper/packSlopes.ts'
import {halfWidth} from '../field.ts'
import Stencil from '../ornament/Stencil.ts'
import {florets, pomegranate, sprig} from './pomegranate.ts'

/** the texels of the die: the right half of one column and the left half of the next, dropped by half a repeat */
export const [width, height] = [512, 1488]
/** how many columns run from the middle of a main wall to its corner, and the width of one and the height of the repeat, in meters */
export const pitch = halfWidth / 20
export const repeatHeight = damaskRepeat.size[1]
/** how far the distances reach either way, in meters */
export const reach = 0.0023

/** The redrawn print: the slopes of its relief in red and green, how far it is to the edge of the gold in blue and how far to that of the pattern in the satin in alpha. */
export default function lampasDie() {
  const gold = printed(place => {
    place(s => s.place(0, 0, () => sprig(s), 0, 0.9), 0)
    place(pomegranate, repeatHeight / 2)
  })
  const satin = printed(place => place(florets, repeatHeight / 2))
  const texel = pitch / width
  // Padded gold: it rises steeply from its edge and levels out 4 mm in.
  const relief = gold.map(distance => {
    const t = Math.min(1, Math.max(0, distance * texel / 0.004))
    return Math.sqrt(1 - (1 - t) ** 2)
  })
  const pixels = new Uint8Array(width * height * 4)
  for (let i = 0; i < relief.length; i++) {
    const x = i % width
    const along = relief[x === width - 1 ? i : i + 1] - relief[x === 0 ? i : i - 1]
    const up = relief[(i + width) % relief.length] - relief[(i + relief.length - width) % relief.length]
    pixels[i * 4] = byte(128 + along * 127)
    pixels[i * 4 + 1] = byte(128 + up * 127)
    pixels[i * 4 + 2] = byte(128 + gold[i] * texel / reach * 127)
    pixels[i * 4 + 3] = byte(128 + Math.min(satin[i], -gold[i] - 6) * texel / reach * 127)
  }
  return pixels
}

/** Draws the repeat’s two columns wherever the die can see them, each motif at the height the old one hung at. */
function printed(draw: (place: (motif: (s: Stencil) => void, rise: number) => void) => void) {
  const unit = damaskRepeat.scale / 100
  const stencil = new Stencil({
    width,
    height,
    spanX: pitch,
    spanY: repeatHeight,
  })
  draw((motif, rise) => {
    for (const column of [-1, 0, 1, 2]) {
      for (const row of [-2, -1, 0, 1]) {
        const drop = Math.abs(column % 2) * repeatHeight / 2
        // As much narrower than it was as its column is.
        stencil.place(column * pitch, rise + row * repeatHeight + drop, () => motif(stencil), 0, unit * pitch / (damaskRepeat.size[0] / 2), unit)
      }
    }
  })
  return stencil.read()
}
