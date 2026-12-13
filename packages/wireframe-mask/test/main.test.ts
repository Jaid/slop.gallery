import {beforeAll, describe, expect, test} from 'bun:test'

import {encodeOptions, wireframeDefaults, WireframeModule, wireframeParameters} from '../src/main.ts'
import card, {brightness} from './card.ts'

let module: WireframeModule
beforeAll(async () => {
  module = await WireframeModule.load()
})
describe('options', () => {
  test('encode in order, the defaults filling in', () => {
    expect([...encodeOptions()]).toEqual(wireframeParameters.map(({value}) => Math.fround(value)))
    const encoded = encodeOptions({
      relax: 3,
      mesh: 0.2,
    })
    expect(encoded[3]).toBe(3)
    expect(encoded[7]).toBe(Math.fround(0.2))
    expect(encoded[0]).toBe(wireframeDefaults.spacing)
  })
  test('every default lies within its range and on its step', () => {
    for (const {key, max, min, step, value} of wireframeParameters) {
      expect(value, key).toBeGreaterThanOrEqual(min)
      expect(value, key).toBeLessThanOrEqual(max)
      expect(Math.abs((value - min) / step - Math.round((value - min) / step)), key).toBeLessThan(1e-9)
    }
  })
})
describe('module', () => {
  test('loads from its own file or from bytes', async () => {
    const bytes = await Bun.file(new URL('../src/wireframe_mask.wasm', import.meta.url)).arrayBuffer()
    const fromBytes = await WireframeModule.load(bytes)
    const picture = card(96, 64)
    expect(fromBytes.draw(picture).data).toEqual(module.draw(picture).data)
  })
  test('draws a mask as large as the picture, the same every time', () => {
    const picture = card(320, 240)
    const mask = module.draw(picture)
    expect(mask.width).toBe(320)
    expect(mask.height).toBe(240)
    expect(mask.data).toHaveLength(320 * 240)
    expect(module.draw(picture).data).toEqual(mask.data)
  })
  test('the crate’s defaults are the ones listed here', () => {
    const picture = card(256, 192)
    expect(module.draw(picture, wireframeDefaults).data).toEqual(module.draw(picture).data)
  })
  test('lights a mesh over part of the picture, brightest along its edges', () => {
    const picture = card(1024, 768)
    const {data, width} = module.draw(picture)
    const lit = data.filter(value => value > 12).length / data.length
    expect(lit).toBeGreaterThan(0.05)
    expect(lit).toBeLessThan(0.6)
    // The disc’s rim is an edge, its middle is plain: the lines along the rim shine fully, the mesh inside dimmer.
    let rim = 0
    for (let step = 0; step < 72; step++) {
      const angle = step / 72 * Math.PI * 2
      const x = Math.round(0.35 * 1024 + 0.2 * 768 * Math.cos(angle))
      const y = Math.round(0.5 * 768 + 0.2 * 768 * Math.sin(angle))
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          rim = Math.max(rim, data[(y + dy) * width + x + dx])
        }
      }
    }
    expect(rim).toBeGreaterThan(240)
    let inside = 0
    for (let y = 334; y < 434; y++) {
      for (let x = 308; x < 408; x++) {
        inside = Math.max(inside, data[y * width + x])
      }
    }
    expect(inside).toBeGreaterThan(40)
    expect(inside).toBeLessThan(200)
  })
  test('the options change the mesh', () => {
    const picture = card(512, 384)
    const plain = brightness(module.draw(picture))
    expect(brightness(module.draw(picture, {spacing: 18}))).toBeLessThan(plain * 0.8)
    expect(brightness(module.draw(picture, {width: 3}))).toBeGreaterThan(plain * 1.3)
    expect(brightness(module.draw(picture, {
      vertices: 0,
      mesh: 0,
    }))).toBeLessThan(plain * 0.6)
  })
  test('looks the same at any size, only finer', () => {
    const [small, large] = [512, 2048].map(width => brightness(module.draw(card(width, width * 3 / 4))))
    expect(Math.abs(small - large) / large).toBeLessThan(0.15)
  })
  test('fades out where the picture is transparent', () => {
    expect(brightness(module.draw(card(200, 150, 0)))).toBe(0)
    const half = brightness(module.draw(card(200, 150, 128)))
    const full = brightness(module.draw(card(200, 150)))
    expect(half).toBeGreaterThan(0)
    expect(half).toBeLessThan(full)
  })
  test('draws a sliver and a single pixel', () => {
    expect(module.draw(card(1, 1)).data).toHaveLength(1)
    expect(module.draw(card(2000, 3)).data).toHaveLength(6000)
  })
  test('refuses pictures it can’t draw', () => {
    expect(() => module.draw({
      data: new Uint8Array(12),
      width: 2,
      height: 2,
    })).toThrow(RangeError)
    expect(() => module.draw({
      data: new Uint8Array(0),
      width: 0,
      height: 0,
    })).toThrow(RangeError)
  })
  test('warms up on a test card', () => {
    expect(() => module.warm()).not.toThrow()
  })
})
