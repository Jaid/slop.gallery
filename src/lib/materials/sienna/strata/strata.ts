import {mulberry32} from 'math/random'
import hsl from 'okhsl'

import {byte} from '../../vesper/packSlopes.ts'

/** the texels of the section: along the beds and up through them */
export const [width, height] = [512, 2560]
/** the lengths it covers before it starts over, in meters */
export const [length, depth] = [1.28, 5.12]

/** An earth of Siena: its color, how hard it is, so how far it stands out of the wall, how much coarse grain it holds and how strongly it is laminated. */
type Earth = readonly [tint: number, hard: number, grain: number, lamina: number]
const earths = {
  raw: [hsl.integer(67, 52, 42), 0.45, 0.35, 0.5],
  burnt: [hsl.integer(40, 60, 28), 0.6, 0.3, 0.7],
  umber: [hsl.integer(54, 38, 19), 0.3, 0.2, 0.9],
  rose: [hsl.integer(38, 38, 43), 0.5, 0.45, 0.5],
  verde: [hsl.integer(148, 18, 35), 0.35, 0.2, 1],
  lime: [hsl.integer(74, 24, 52), 0.9, 0.7, 0.3],
  soot: [hsl.integer(50, 18, 16), 0.2, 0.1, 0.4],
  ocher: [hsl.integer(58, 55, 36), 0.5, 0.6, 0.6],
} satisfies Record<string, Earth>
/** the order the beds were laid down in, with how thick each is in centimeters */
const beds: ReadonlyArray<readonly [earth: keyof typeof earths, thickness: number]> = [
  ['burnt', 21],
  ['ocher', 8],
  ['burnt', 13],
  ['soot', 1.2],
  ['raw', 17],
  ['rose', 6],
  ['raw', 9],
  ['lime', 2.6],
  ['verde', 14],
  ['umber', 3],
  ['verde', 8],
  ['lime', 4],
  ['rose', 19],
  ['burnt', 5],
  ['rose', 8],
  ['umber', 11],
  ['soot', 2],
  ['burnt', 24],
  ['ocher', 12],
  ['lime', 1.6],
  ['ocher', 7],
  ['raw', 22],
  ['verde', 2.4],
  ['raw', 6],
  ['burnt', 10],
  ['umber', 16],
  ['rose', 3],
  ['umber', 7],
  ['burnt', 18],
  ['lime', 6],
  ['raw', 11],
  ['ocher', 15],
  ['soot', 1.5],
  ['rose', 12],
  ['verde', 9],
  ['umber', 5],
  ['ocher', 20],
  ['burnt', 15],
  ['raw', 8],
  ['rose', 10],
  ['lime', 3],
  ['burnt', 9],
  ['umber', 13],
  ['ocher', 9],
  ['raw', 14],
  ['soot', 2.2],
  ['rose', 7],
]
const smooth = (t: number) => t * t * (3 - 2 * t)
/** Tileable value noise, each octave half as strong as the one before. */
function noise(seed: number, columns: number, rows: number, octaves: number) {
  const state = mulberry32.create(seed)
  const out = new Float32Array(width * height)
  const column = new Uint16Array(width)
  const blend = new Float32Array(width)
  for (let octave = 0; octave < octaves; octave++) {
    const across = columns * 2 ** octave
    const up = rows * 2 ** octave
    const strength = 0.5 ** octave
    const lattice = Float32Array.from({length: across * up}, () => (mulberry32.sample(state) * 2 - 1) * strength)
    for (let x = 0; x < width; x++) {
      const at = x / width * across
      column[x] = Math.floor(at)
      blend[x] = smooth(at - column[x])
    }
    for (let y = 0; y < height; y++) {
      const at = y / height * up
      const row = Math.floor(at)
      const rise = smooth(at - row)
      const low = row * across
      const high = (row + 1) % up * across
      for (let x = 0; x < width; x++) {
        const left = column[x]
        const right = left + 1 === across ? 0 : left + 1
        const t = blend[x]
        const bottom = lattice[low + left] + (lattice[low + right] - lattice[low + left]) * t
        const top = lattice[high + left] + (lattice[high + right] - lattice[high + left]) * t
        out[y * width + x] += bottom + (top - bottom) * rise
      }
    }
  }
  return out
}
/** Pebbles washed in with the beds, lying flat as they settled: how much of each texel one covers, signed by whether it is pale or dark. */
function pebbles() {
  const state = mulberry32.create(133)
  const random = () => mulberry32.sample(state)
  const out = new Float32Array(width * height)
  const texel = length / width
  for (let n = 0; n < 1700; n++) {
    const [cx, cy] = [random() * width, random() * height]
    const size = (0.0013 + 0.0062 * random() ** 4) / texel
    const flat = 0.45 + random() * 0.4
    const lean = (random() - 0.5) * 0.5
    const tone = (random() < 0.66 ? 1 : -1) * (0.35 + random() * 0.65)
    const reach = Math.ceil(size + 1)
    for (let v = -reach; v <= reach; v++) {
      for (let u = -reach; u <= reach; u++) {
        const cover = Math.min(1, Math.max(0, size + 0.5 - Math.hypot(u, (v - u * lean) / flat)))
        if (!cover) {
          continue
        }
        const at = Math.floor(cy + v + height) % height * width + Math.floor(cx + u + width) % width
        out[at] += (tone - out[at]) * cover
      }
    }
  }
  return out
}
const linear = (value: number) => (value / 255) ** 2.2
/** linear light in 4096 steps, as the bytes it is stored in */
const encoding = Uint8Array.from({length: 4096}, (_, i) => byte((i / 4095) ** (1 / 2.2) * 255))
const encoded = (value: number) => encoding[Math.min(4095, Math.max(0, Math.round(value * 4095)))]

/** A section through the hill under Siena: its beds of earth, laminated, flecked with lime and charcoal, in sRGB, with how far each grain of it stands out of the cut in alpha. */
export default function strata() {
  const pixels = new Uint8Array(width * height * 4)
  const total = beds.reduce((sum, [, thickness]) => sum + thickness, 0)
  // Every bed in texels, its earth spelled out, so the millions of grains below only look numbers up.
  let top = 0
  const laid = beds.map(([earth, thickness]) => {
    const [tint, hard, grain, lamina] = earths[earth]
    const floor = top
    top += thickness / total * height
    return {
      floor,
      top,
      hard,
      grain,
      lamina,
      red: linear(tint >> 16),
      green: linear(tint >> 8 & 0xFF),
      blue: linear(tint & 0xFF),
    }
  })
  const bedAt = Uint8Array.from({length: height}, (_, y) => laid.findLastIndex(({floor}) => floor <= y))
  const wobble = noise(7, 4, 40, 3)
  const clouds = noise(19, 4, 32, 4)
  const sand = noise(41, 128, 640, 2)
  const layers = noise(83, 2, 256, 3)
  const stones = pebbles()
  for (const [i, element] of wobble.entries()) {
    const level = (Math.floor(i / width) + element * 7 + sand[i] * 0.45 + height) % height
    const row = Math.floor(level)
    // A row in which one bed ends and the next begins holds both.
    const index = level < laid[bedAt[row]].floor ? bedAt[row] - 1 : bedAt[row]
    const {floor, grain, hard, lamina, top: ceiling} = laid[index]
    // The first texel of a bed still holds some of the one under it, so contacts are smooth instead of stepped.
    const under = laid[index ? index - 1 : laid.length - 1]
    const blend = Math.min(1, level - floor)
    const red = under.red + (laid[index].red - under.red) * blend
    const green = under.green + (laid[index].green - under.green) * blend
    const blue = under.blue + (laid[index].blue - under.blue) * blend
    const inside = Math.min(level - floor, ceiling - level)
    // Beds darken toward their foot, where the finest clay settled.
    const settled = (level - floor) / (ceiling - floor)
    const tone = (1 + clouds[i] * 0.16 + layers[i] * 0.2 * lamina + sand[i] * 0.16 * (0.4 + grain) + (settled - 0.5) * 0.22) * (0.72 + 0.28 * Math.min(1, inside / 1.6))
    // Coarse beds hold more of the pebbles than fine ones, and all of them in drifts.
    const stone = stones[i] * (0.15 + grain) * Math.min(1, Math.max(0, clouds[i] * 2.2 + 0.55))
    const chalk = Math.max(0, stone) * 0.7
    const clean = (1 - chalk) * (1 - Math.max(0, -stone) * 0.7)
    pixels[i * 4] = encoded(red * tone * clean + 0.38 * chalk)
    pixels[i * 4 + 1] = encoded(green * tone * clean + 0.32 * chalk)
    pixels[i * 4 + 2] = encoded(blue * tone * clean + 0.23 * chalk)
    pixels[i * 4 + 3] = byte((hard * 0.5 * Math.min(1, inside / 4) + 0.28 + layers[i] * 0.07 * lamina + sand[i] * 0.06 + Math.abs(stone) * 0.16) * 255)
  }
  return pixels
}
