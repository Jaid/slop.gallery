import type {CookieDesign} from './designs.ts'

import scatter from '../lib/scatter.ts'
import {cutters} from './cutters.ts'
import IcedCookie from './IcedCookie.ts'
import {cookieSpan, cookieTexels, sheetLayout, steepest} from './sheetLayout.ts'

/** the pixels of a sheet, RGBA8 each, their rows running bottom up as a texture’s v does */
export type BakingSheet = {
  height: number
  /** how steeply the icing rises across and up, how sheltered it lies and how much sugar sticks to it */
  reliefs: Uint8Array<ArrayBuffer>
  /** the color of the icing in sRGB, already weighed by how much of it there is, which is its alpha */
  tones: Uint8Array<ArrayBuffer>
  width: number
}

/** sRGB bytes of 1024 steps of linear light, their squares evenly spaced, so the dark ones are as fine as the light ones */
const encoded = Uint8Array.from({length: 1025}, (_, i) => {
  const light = (i / 1024) ** 2
  return Math.round(255 * (light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055))
})
const dithers = Float32Array.from({length: 1024}, (_, i) => scatter(i) - 0.5)
const signed = (slope: number, dither: number) => Math.min(255, Math.max(0, Math.round(127.5 + 127.5 * slope / steepest + dither)))
/** Ices a sheet of cookies, one of every design side by side, see {@link sheetLayout}, painted once and then only looked up. It takes about half a second, so a worker does it, see `icing.ts`. */
export default function bakingSheet(designs: ReadonlyArray<CookieDesign>): BakingSheet {
  const {columns, rows} = sheetLayout(designs.length)
  const [width, height] = [columns * cookieTexels, rows * cookieTexels]
  const tones = new Uint8Array(width * height * 4)
  const reliefs = new Uint8Array(width * height * 4)
  const perUnit = cookieTexels / cookieSpan / 2
  for (const [index, {cutter, ice}] of designs.entries()) {
    const cookie = new IcedCookie(cutters[cutter], index)
    ice(cookie)
    const shelter = cookie.shelter()
    const corner = (Math.floor(index / columns) * width + index % columns) * cookieTexels
    const {cover, height: raised, sugared, tone: icing} = cookie
    for (let j = 0; j < cookieTexels; j++) {
      const [below, above] = [j ? -cookieTexels : 0, j < cookieTexels - 1 ? cookieTexels : 0]
      for (let i = 0; i < cookieTexels; i++) {
        const at = j * cookieTexels + i
        const to = (corner + j * width + i) * 4
        const across = (raised[i < cookieTexels - 1 ? at + 1 : at] - raised[i ? at - 1 : at]) * perUnit
        const up = (raised[at + above] - raised[at + below]) * perUnit
        for (let k = 0; k < 3; k++) {
          tones[to + k] = encoded[Math.round(1024 * Math.sqrt(icing[at * 3 + k] * cover[at]))]
        }
        tones[to + 3] = Math.round(255 * cover[at])
        // Half a step of noise keeps the steps between slopes from showing on smooth icing.
        const dither = dithers[at * 7 + index * 31 & 1023]
        reliefs[to] = signed(across, dither)
        reliefs[to + 1] = signed(up, dither)
        reliefs[to + 2] = Math.round(255 * shelter[at])
        reliefs[to + 3] = Math.round(255 * sugared[at])
      }
    }
  }
  return {
    height,
    reliefs,
    tones,
    width,
  }
}
