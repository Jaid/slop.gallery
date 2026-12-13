import type {Texture} from 'three/webgpu'

import {describe, expect, test} from 'bun:test'

import {maskTexture, wireframeNode} from '../src/three/main.ts'

const imageOf = ({image}: Texture) => image as {
  height: number
  width: number
}
const mask = {
  data: Uint8Array.of(1, 2, 3, 4, 5, 6),
  width: 3,
  height: 2,
}
describe('three', () => {
  test('a mask texture holds the mask in one channel, its rows bottom up', () => {
    const texture = maskTexture(mask, 'test')
    try {
      expect(texture.name).toBe('test')
      expect(texture.image.width).toBe(3)
      expect(texture.image.height).toBe(2)
      expect([...texture.image.data as Uint8Array]).toEqual([4, 5, 6, 1, 2, 3])
      expect(texture.generateMipmaps).toBe(true)
      // The mask itself stays as it was.
      expect([...mask.data]).toEqual([1, 2, 3, 4, 5, 6])
    } finally {
      texture.dispose()
    }
  })
  test('refuses a mask of another size', () => {
    expect(() => maskTexture({
      ...mask,
      width: 4,
    })).toThrow(RangeError)
  })
  test('a node shows nothing until the mask comes, then swaps it in', async () => {
    const drawing = Promise.withResolvers<typeof mask>()
    const wireframe = wireframeNode(drawing.promise)
    const pending = wireframe.node.value
    expect(imageOf(pending).width).toBe(1)
    const disposed: Array<string> = []
    pending.addEventListener('dispose', () => disposed.push('pending'))
    drawing.resolve(mask)
    expect(await wireframe.ready).toBe(true)
    const shown = wireframe.node.value
    expect(shown).not.toBe(pending)
    expect(imageOf(shown).width).toBe(3)
    shown.addEventListener('dispose', () => disposed.push('shown'))
    wireframe.dispose()
    expect(disposed).toEqual(['pending', 'shown'])
  })
  test('a node disposed before its mask comes never shows it', async () => {
    const drawing = Promise.withResolvers<typeof mask>()
    const wireframe = wireframeNode(drawing.promise)
    const pending = wireframe.node.value
    wireframe.dispose()
    drawing.resolve(mask)
    expect(await wireframe.ready).toBe(false)
    expect(wireframe.node.value).toBe(pending)
  })
  test('a node passes a failed drawing on', async () => {
    const wireframe = wireframeNode(Promise.reject(new Error('no picture')))
    await expect(wireframe.ready).rejects.toThrow('no picture')
    wireframe.dispose()
  })
  test('a node takes a mask drawn already', async () => {
    const wireframe = wireframeNode(mask)
    expect(await wireframe.ready).toBe(true)
    expect(imageOf(wireframe.node.value).height).toBe(2)
    wireframe.dispose()
  })
})
