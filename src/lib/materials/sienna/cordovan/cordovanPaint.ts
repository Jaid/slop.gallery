import type {Dyes} from '#src/rooms/sienna/carpet/Flora.ts'

import garden, {plate} from './garden.ts'

/** the carpet’s dyes as glazes over silver leaf, brighter than wool */
export const glazes: Dyes = {
  ink: '#0a0d1a',
  blue: '#0f2242',
  lapis: '#22487a',
  sky: '#4a7b95',
  jade: '#1a5f54',
  sage: '#5f7c55',
  plum: '#3a1228',
  red: '#741a25',
  coral: '#93382b',
  pink: '#a4604d',
  straw: '#a67a36',
  honey: '#d39c47',
  flax: '#ab9363',
  pearl: '#c9b588',
}

/** The painted hide, with how much leaf shows through the glazes in its alpha. */
export default function cordovanPaint() {
  const pixels = garden(glazes)
  const leaf = garden(plate)
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i + 3] = leaf[i + 1]
  }
  return new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength)
}
