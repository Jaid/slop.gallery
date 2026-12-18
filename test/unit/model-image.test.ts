import {afterEach, expect, spyOn, test} from 'bun:test'

import captionImage from '../../src/lib/ai/captionImage.ts'
import * as modelImageModule from '../../src/lib/ai/modelImage.ts'
import xrayImage, {xrayImageEdge} from '../../src/lib/ai/xrayImage.ts'
import reencodeImage from '../../src/lib/reencodeImage.ts'
import inlineEncoder from './fixtures/inlineEncoder.ts'

inlineEncoder()
const {default: modelImage, maximumModelImageEdge, modelImageSize} = modelImageModule
const previous = {
  createImageBitmap: globalThis.createImageBitmap,
  OffscreenCanvas: globalThis.OffscreenCanvas,
}
afterEach(() => Object.assign(globalThis, previous))
/** a real image of the fixtures, named after its size */
const fixture = (name: string) => Bun.file(`${import.meta.dir}/fixtures/model-images/${name}`).bytes()
/** a stand-in for the browser’s WebP encoder, which records what it got */
const encoder = () => {
  const encoded = new Blob([new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x1A, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50])], {type: 'image/webp'})
  return spyOn(modelImageModule, 'toWebp').mockResolvedValue(encoded)
}
test('the longest edge of what models get is 2048 px', () => {
  expect(maximumModelImageEdge).toBe(2048)
})
test('only PNG, JPEG and WebP signatures count as formats image models take', () => {
  expect(modelImageModule.modelImageType(new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))).toBe('image/png')
  expect(modelImageModule.modelImageType(new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0]))).toBe('image/jpeg')
  expect(modelImageModule.modelImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))).toBe('image/webp')
  expect(modelImageModule.modelImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]))).toBeUndefined()
  expect(modelImageModule.modelImageType(new Uint8Array([0xFF, 0x0A, 0xFA, 0x1F]))).toBeUndefined()
  expect(modelImageModule.modelImageType(new Uint8Array([0, 0, 0, 0x0C, 0x4A, 0x58, 0x4C, 0x20]))).toBeUndefined()
})
test('the size of a PNG, JPEG or WebP is read off its header, whatever kind of JPEG or WebP it is', async () => {
  const sizes = {
    '4097x3.png': [4097, 3],
    '2048x1.png': [2048, 1],
    '3x2049.jpg': [3, 2049],
    // SOF2, after the quantization tables
    '2500x7-progressive.jpg': [2500, 7],
    // Exif ahead of the frame header, turned by 90°, which leaves the stored size as it is
    '1999x3-exif.jpg': [1999, 3],
    // VP8
    '2049x5-lossy.webp': [2049, 5],
    // VP8L
    '3x4096-lossless.webp': [3, 4096],
    '2x2.webp': [2, 2],
    // VP8X, for its alpha
    '5000x9-alpha.webp': [5000, 9],
  }
  for (const [name, [width, height]] of Object.entries(sizes)) {
    expect(modelImageSize(await fixture(name)), name).toEqual({
      width,
      height,
    })
  }
})
test('an image whose header tells no size has none', async () => {
  const png = await fixture('2048x1.png')
  const jpeg = await fixture('3x2049.jpg')
  for (const bytes of [
    // a JXL codestream
    new Uint8Array([0xFF, 0x0A, 0xFA, 0x1F, 0x19, 0x00]),
    png.slice(0, 20),
    jpeg.slice(0, 100),
    // RIFF WEBP with nothing after its chunk’s name
    new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x1A, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4C]),
    new Uint8Array,
  ]) {
    expect(modelImageSize(bytes)).toBeUndefined()
  }
})
test('a merge’s PNG, JPEG or WebP that fits goes to the model as it is, without being decoded', async () => {
  const toWebp = encoder()
  try {
    for (const name of ['2048x1.png', '1999x3-exif.jpg', '2x2.webp']) {
      const bytes = await fixture(name)
      // Media types can’t be trusted; the header tells.
      expect(await modelImage(new Blob([bytes], {type: 'image/jxl'}))).toEqual(bytes)
    }
    expect(toWebp).not.toHaveBeenCalled()
  } finally {
    toWebp.mockRestore()
  }
})
test('a merge’s image that is larger, of a format models reject or of a size its header doesn’t tell is scaled down to fit into a WebP', async () => {
  const toWebp = encoder()
  try {
    const images = [
      await fixture('4097x3.png'),
      await fixture('3x4096-lossless.webp'),
      await fixture('2500x7-progressive.jpg'),
      new Uint8Array([0xFF, 0x0A, 0xFA, 0x1F, 0x19, 0x00]),
    ].map(bytes => new Blob([bytes]))
    for (const image of images) {
      expect(modelImageModule.modelImageType(await modelImage(image))).toBe('image/webp')
    }
    expect(toWebp.mock.calls).toEqual(images.map(image => [image, maximumModelImageEdge]))
  } finally {
    toWebp.mockRestore()
  }
})
test('a caption’s image is a WebP of at most 2048 px: a WebP that fits as it is, typed as one, anything else re-encoded', async () => {
  const toWebp = encoder()
  try {
    const webp = await fixture('2x2.webp')
    const typed = new Blob([webp], {type: 'image/webp'})
    expect(await captionImage(typed)).toBe(typed)
    const untyped = await captionImage(new Blob([webp]))
    expect(untyped.type).toBe('image/webp')
    expect(await untyped.bytes()).toEqual(webp)
    expect(toWebp).not.toHaveBeenCalled()
    const others = [await fixture('2048x1.png'), await fixture('5000x9-alpha.webp')].map(bytes => new Blob([bytes]))
    for (const image of others) {
      await captionImage(image)
    }
    expect(toWebp.mock.calls).toEqual(others.map(image => [image, maximumModelImageEdge, 0.9]))
  } finally {
    toWebp.mockRestore()
  }
})
test('an X-ray’s image is a WebP of at most 1024 px: a WebP that fits as it is, typed as one, anything else re-encoded, also where it would fit a merge', async () => {
  const toWebp = encoder()
  try {
    expect(xrayImageEdge).toBe(1024)
    const webp = await fixture('2x2.webp')
    const typed = new Blob([webp], {type: 'image/webp'})
    expect(await xrayImage(typed)).toBe(typed)
    const untyped = await xrayImage(new Blob([webp]))
    expect(untyped.type).toBe('image/webp')
    expect(await untyped.bytes()).toEqual(webp)
    expect(toWebp).not.toHaveBeenCalled()
    const others = [await fixture('2048x1.png'), await fixture('2049x5-lossy.webp'), await fixture('1999x3-exif.jpg')].map(bytes => new Blob([bytes]))
    for (const image of others) {
      await xrayImage(image)
    }
    expect(toWebp.mock.calls).toEqual(others.map(image => [image, xrayImageEdge, 0.9]))
  } finally {
    toWebp.mockRestore()
  }
})
test('re-encoding scales an image down to fit within the longest edge it may have, and keeps the size of one that fits', async () => {
  const canvases: Array<[number, number]> = []
  const drawn: Array<Array<number>> = []
  Object.assign(globalThis, {
    createImageBitmap: async () => ({
      width: 5000,
      height: 9,
      close() {},
    }),
    OffscreenCanvas: class {
      constructor(width: number, height: number) {
        canvases.push([width, height])
      }
      async convertToBlob({type}: {type: string}) {
        return new Blob([], {type})
      }
      getContext() {
        return {drawImage: (_image: unknown, ...rectangle: Array<number>) => drawn.push(rectangle)}
      }
    },
  })
  await reencodeImage(new Blob, 'image/webp', 0.9, 2048)
  await reencodeImage(new Blob, 'image/png')
  expect(canvases).toEqual([[2048, 4], [5000, 9]])
  expect(drawn).toEqual([[0, 0, 2048, 4], [0, 0, 5000, 9]])
})
