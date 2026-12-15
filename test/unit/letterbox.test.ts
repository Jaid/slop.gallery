import {afterEach, expect, spyOn, test} from 'bun:test'

import {createAiBackend} from '../../src/lib/ai/backends/index.ts'
import {letterbox, letterboxOf, unletterbox} from '../../src/lib/ai/letterbox.ts'
import {readAiSettings} from '../../src/lib/ai/settings.ts'
import inlineEncoder from './fixtures/inlineEncoder.ts'

inlineEncoder()
const previous = {
  createImageBitmap: globalThis.createImageBitmap,
  OffscreenCanvas: globalThis.OffscreenCanvas,
}
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, 'fetch'>> | undefined
afterEach(() => {
  Object.assign(globalThis, previous)
  fetchSpy?.mockRestore()
  fetchSpy = undefined
})
/** what the canvas doubles were asked to do: their sizes, what they filled and where they drew, and what they encoded to */
type Drawing = {
  calls: Array<Array<unknown>>
  encoded: Array<{
    quality?: number
    type: string
  }>
  size: [number, number]
}
/** the signatures of what the canvas doubles encode, so image models take them by their type */
const signatures: Record<string, Array<number>> = {
  'image/png': [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A],
  'image/webp': [0x52, 0x49, 0x46, 0x46, 0x1A, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50],
}
/** Stands in for the browser: decodes every image to the next of `sizes`, in turn, and records every canvas. */
const browser = (...sizes: Array<[number, number]>) => {
  const drawings: Array<Drawing> = []
  const bitmaps = sizes.map(([width, height]) => ({
    width,
    height,
    close() {},
  }))
  Object.assign(globalThis, {
    createImageBitmap: async () => bitmaps.shift(),
    OffscreenCanvas: class {
      readonly drawing: Drawing
      constructor(width: number, height: number) {
        this.drawing = {
          size: [width, height],
          calls: [],
          encoded: [],
        }
        drawings.push(this.drawing)
      }
      async convertToBlob({quality, type}: {
        quality?: number
        type: string
      }) {
        this.drawing.encoded.push({
          type,
          ...quality === undefined ? {} : {quality},
        })
        return new Blob([new Uint8Array(signatures[type])], {type})
      }
      getContext() {
        const {calls} = this.drawing
        return {
          set fillStyle(style: string) {
            calls.push(['fillStyle', style])
          },
          fillRect: (...rectangle: Array<number>) => calls.push(['fillRect', ...rectangle]),
          drawImage: (_image: unknown, ...rectangle: Array<number>) => calls.push(['drawImage', ...rectangle]),
        }
      }
    },
  })
  return drawings
}
test('the letterbox of an image is the smallest canvas of the ratio holding it in its middle, and none for an image of the ratio already', () => {
  expect(letterboxOf({
    width: 64,
    height: 32,
  }, '16:9')).toEqual({
    width: 64,
    height: 36,
    image: {
      left: 0,
      top: 2,
      width: 64,
      height: 32,
    },
  })
  expect(letterboxOf({
    width: 512,
    height: 1024,
  }, '9:16')).toEqual({
    width: 576,
    height: 1024,
    image: {
      left: 32,
      top: 0,
      width: 512,
      height: 1024,
    },
  })
  // an odd margin leaves its extra pixel below or to the right
  expect(letterboxOf({
    width: 2048,
    height: 1,
  }, '8:1')).toEqual({
    width: 2048,
    height: 256,
    image: {
      left: 0,
      top: 127,
      width: 2048,
      height: 1,
    },
  })
  expect(letterboxOf({
    width: 1024,
    height: 768,
  }, '4:3')).toBeUndefined()
  expect(letterboxOf({
    width: 768,
    height: 1024,
  }, '3:4')).toBeUndefined()
  // within a pixel of the ratio, as scaling a 1832 × 1374 work down to 1024 px rounds it
  expect(letterboxOf({
    width: 1023,
    height: 768,
  }, '4:3')).toBeUndefined()
})
test('an image is letterboxed onto a black canvas without scaling, and the answer cut back out at its own resolution, off the main thread', async () => {
  const drawings = browser([64, 32], [128, 72], [2, 2])
  const box = letterboxOf({
    width: 64,
    height: 32,
  }, '16:9')!
  const boxed = await letterbox(new Blob, box)
  expect(boxed.type).toBe('image/webp')
  // the answer, of the canvas at twice its size
  const cut = await unletterbox(new Blob, box)
  expect(cut.type).toBe('image/png')
  // an answer far coarser than the canvas still keeps a pixel of the image’s part
  await unletterbox(new Blob, letterboxOf({
    width: 2048,
    height: 1,
  }, '8:1')!)
  expect(drawings).toEqual([{
    size: [64, 36],
    calls: [['fillStyle', '#000'], ['fillRect', 0, 0, 64, 36], ['drawImage', 0, 2, 64, 32]],
    encoded: [{
      type: 'image/webp',
      quality: 0.9,
    }],
  }, {
    size: [128, 64],
    calls: [['drawImage', 0, 4, 128, 64, 0, 0, 128, 64]],
    encoded: [{type: 'image/png'}],
  }, {
    size: [2, 1],
    calls: [['drawImage', 0, 1, 2, 1, 0, 0, 2, 1]],
    encoded: [{type: 'image/png'}],
  }])
})
/** a work of `width` × `height` as the X-ray engine gets it, a WebP within 1024 px */
const workOf = (width: number, height: number) => {
  const decoder = new Bun.Image(Uint8Array.fromBase64('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACAQMAAABIeJ9nAAAAA1BMVEX/AAAZ4gk3AAAADElEQVQI12NgYGAAAAAEAAEnNCcKAAAAAElFTkSuQmCC'))
  return decoder.resize(width, height).webp().blob()
}
/** an image as far as its signature of `type` */
const signed = (type: string) => Uint8Array.from(signatures[type])
/** OpenRouter’s chat completion answering with the PNG `image`, as it answers image models */
const answering = (image: Uint8Array) => Response.json({
  id: 'test',
  object: 'chat.completion',
  created: 1,
  model: 'google/gemini-nano-banana-3',
  choices: [{
    index: 0,
    finish_reason: 'stop',
    message: {
      role: 'assistant',
      content: '',
      images: [{
        type: 'image_url',
        image_url: {url: `data:image/png;base64,${image.toBase64()}`},
      }],
    },
  }],
})
type ChatRequest = {
  image_config?: {aspect_ratio?: string}
  messages: Array<{content: Array<{
    image_url?: {url: string}
    type: string
  }>}>
  model: string
}
/** the chat completion OpenRouter was asked for, and where */
const asked = () => {
  const [[url, init]] = fetchSpy!.mock.calls
  const request = JSON.parse(init!.body as string) as ChatRequest
  return {
    url,
    request,
    images: request.messages[0].content.filter(part => part.type === 'image_url').map(part => part.image_url!.url),
  }
}
const xrayOf = (work: Blob, aspect: number) => createAiBackend(readAiSettings('?ai_host=openrouter.nas.lan'), '').xray(work, {
  aspect,
  signal: AbortSignal.timeout(5000),
})
test('OpenRouter is asked for the X-ray of a work its image model’s ratios miss on a letterboxed canvas of its closest one, cut back to the work’s part', async () => {
  // a 2:1 work, which Nano Banana 3 only answers in 16:9
  const work = await workOf(64, 32)
  const drawings = browser([64, 32], [128, 72])
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(answering(signed('image/png')))
  const xray = await xrayOf(work, 2)
  expect(xray.type).toBe('image/png')
  const {images, request, url} = asked()
  expect(url).toBe('https://openrouter.nas.lan/api/v1/chat/completions')
  expect(request.model).toBe('google/gemini-nano-banana-3')
  expect(request.image_config).toEqual({aspect_ratio: '16:9'})
  expect(images).toEqual([`data:image/webp;base64,${signed('image/webp').toBase64()}`])
  expect(drawings.map(({calls, size}) => ({
    size,
    calls,
  }))).toEqual([{
    size: [64, 36],
    calls: [['fillStyle', '#000'], ['fillRect', 0, 0, 64, 36], ['drawImage', 0, 2, 64, 32]],
  }, {
    size: [128, 64],
    calls: [['drawImage', 0, 4, 128, 64, 0, 0, 128, 64]],
  }])
})
test('OpenRouter gets the X-ray’s image as it is where the image model answers its shape', async () => {
  const work = await workOf(64, 48)
  const bytes = await work.bytes()
  const drawings = browser()
  const answer = signed('image/png')
  fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(answering(answer))
  const xray = await xrayOf(work, 4 / 3)
  expect(await xray.bytes()).toEqual(answer)
  const {images, request} = asked()
  expect(request.image_config).toEqual({aspect_ratio: '4:3'})
  expect(images).toEqual([`data:image/webp;base64,${bytes.toBase64()}`])
  expect(drawings).toEqual([])
})
