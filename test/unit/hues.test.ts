import {describe, expect, test} from 'bun:test'

import hsl from 'okhsl'

import {huesOf} from '../../src/lib/hues.ts'

type Rgba = readonly [number, number, number, number?]

/** A picture `width` × `height` of the color `paint` gives each pixel, by its column and its row. */
const pictureOf = (width: number, height: number, paint: (x: number, y: number) => Rgba) => {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [red, green, blue, alpha = 255] = paint(x, y)
      data.set([red, green, blue, alpha], (y * width + x) * 4)
    }
  }
  return {
    data,
    width,
    height,
  }
}
/** How many degrees apart the hues are round the circle, the shorter way. */
const apart = (a: number, b: number) => Math.abs(((a - b) % 360 + 540) % 360 - 180)
const red = [255, 0, 0] as const
const blue = [30, 80, 255] as const
const orange = [255, 140, 0] as const
describe('hues', () => {
  test('find the hue of a picture of one color as OkHSL has it, and the opposite one lacking', () => {
    for (const color of [red, blue, orange, [40, 200, 60], [0, 128, 128]] as const) {
      const hues = huesOf(pictureOf(24, 16, () => color))
      const [hue] = hsl.fromRgb(...color)
      expect(apart(hues!.dominant, hue)).toBeLessThan(1.5)
      expect(apart(hues!.lacking, hues!.dominant)).toBeGreaterThan(178)
    }
  })
  test('find the hue most of a picture shows, and lack one apart from all it shows', () => {
    const hues = huesOf(pictureOf(40, 40, x => (x < 28 ? blue : orange)))!
    expect(apart(hues.dominant, hsl.fromRgb(...blue)[0])).toBeLessThan(1.5)
    // Blue and orange lie nearly opposite each other, which leaves the hues between them lacking.
    expect(apart(hues.lacking, hsl.fromRgb(...blue)[0])).toBeGreaterThan(60)
    expect(apart(hues.lacking, hsl.fromRgb(...orange)[0])).toBeGreaterThan(60)
  })
  test('weigh a hue by how colorful it is, so a dull one makes up less of it', () => {
    const dullRed = [150, 110, 105] as const
    const hues = huesOf(pictureOf(40, 40, x => (x < 26 ? dullRed : blue)))!
    expect(apart(hues.dominant, hsl.fromRgb(...blue)[0])).toBeLessThan(1.5)
  })
  test('find no hue in a picture without color to speak of', () => {
    expect(huesOf(pictureOf(32, 32, x => [x * 8, x * 8, x * 8]))).toBeUndefined()
    // Sepia barely tinted, and a speck of red on gray.
    expect(huesOf(pictureOf(32, 32, x => [120 + x, 108 + x, 96 + x]))).toBeUndefined()
    expect(huesOf(pictureOf(32, 32, (x, y) => (x < 2 && y < 3 ? red : [128, 128, 128])))).toBeUndefined()
  })
  test('leave out what is transparent', () => {
    const hues = huesOf(pictureOf(32, 32, x => (x < 24 ? [...red, 0] : blue)))!
    expect(apart(hues.dominant, hsl.fromRgb(...blue)[0])).toBeLessThan(1.5)
  })
})
