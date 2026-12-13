import {describe, expect, test} from 'bun:test'

import {Texture} from 'three/webgpu'

import {artworkWireframe, keptWireframes} from '../../src/lib/artworkWireframes.ts'

/** The texture of a small work, its pixels a ramp with a bright square on it, which the pool draws at their own size. */
const artworkOf = () => {
  const width = 48
  const height = 32
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const lit = x > 16 && x < 32 && y > 8 && y < 24 ? 240 : x * 3
      data.set([lit, lit, lit, 255], (y * width + x) * 4)
    }
  }
  return new Texture({
    data,
    width,
    height,
  }) as unknown as Texture<HTMLCanvasElement>
}
describe('artwork wireframes', () => {
  test('are drawn once per work and options, the options left out the same as their defaults', async () => {
    const artwork = artworkOf()
    const plain = await artworkWireframe(artwork)
    expect(plain.width).toBe(48)
    expect(await artworkWireframe(artwork, {options: {spacing: 9}})).toBe(plain)
    const coarse = await artworkWireframe(artwork, {options: {spacing: 16}})
    expect(coarse).not.toBe(plain)
    expect(coarse.data).not.toEqual(plain.data)
    expect(await artworkWireframe(artwork, {options: {spacing: 16}})).toBe(coarse)
    // Another work draws its own.
    expect(await artworkWireframe(artworkOf())).not.toBe(plain)
  })
  test('keep the ones of a work asked for last', async () => {
    const artwork = artworkOf()
    const plain = await artworkWireframe(artwork)
    for (let index = 1; index < keptWireframes; index++) {
      await artworkWireframe(artwork, {options: {mesh: index / 10}})
    }
    // Asked for again, it is kept the longest.
    expect(await artworkWireframe(artwork)).toBe(plain)
    await artworkWireframe(artwork, {options: {mesh: 0.9}})
    expect(await artworkWireframe(artwork)).toBe(plain)
    for (let index = 0; index < keptWireframes; index++) {
      await artworkWireframe(artwork, {options: {width: 1 + index / 10}})
    }
    expect(await artworkWireframe(artwork)).not.toBe(plain)
  })
  test('stop waiting for one as its signal aborts, drawing it on for whoever else waits', async () => {
    const artwork = artworkOf()
    const options = {range: 3}
    const controller = new AbortController
    const leaving = artworkWireframe(artwork, {
      options,
      signal: controller.signal,
    })
    const patient = new AbortController
    const staying = artworkWireframe(artwork, {
      options,
      signal: patient.signal,
    })
    controller.abort(new Error('moved on'))
    await expect(leaving).rejects.toThrow('moved on')
    const stayed = await staying
    expect(stayed.width).toBe(48)
    await expect(artworkWireframe(artwork, {signal: AbortSignal.abort(new Error('never mind'))})).rejects.toThrow('never mind')
  })
  test('forget one nobody waits for anymore, so the next to ask draws it anew', async () => {
    const artwork = artworkOf()
    const options = {focus: 2}
    const controller = new AbortController
    const leaving = artworkWireframe(artwork, {
      options,
      signal: controller.signal,
    })
    controller.abort(new Error('moved on'))
    await expect(leaving).rejects.toThrow('moved on')
    const again = await artworkWireframe(artwork, {options})
    expect(again.height).toBe(32)
  })
})
