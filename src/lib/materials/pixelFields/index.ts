import type {PixelFieldName} from './makers.ts'

import {DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, RGFormat} from 'three/webgpu'

import {trackLoadingPromise} from '#src/lib/loadingItems.ts'

type PixelFieldOptions = {
  anisotropy?: number
  /** what every texel holds until the field is made, two or four bytes, which are its channels */
  blank: ReadonlyArray<number>
  height: number
  /** whether it is filtered down a mip chain, true by default */
  mipmaps?: boolean
  width: number
}
type Made = {
  name: PixelFieldName
  pixels: Uint8Array<ArrayBuffer>
}

const fields = new Map<PixelFieldName, DataTexture>
const requests = new Map<PixelFieldName, PromiseWithResolvers<Uint8Array<ArrayBuffer>>>
let worker: Worker | undefined
/**
 * A small tileable texture of numbers for a shader, like noise, scratches or a stamped relief, computed instead of downloaded: linear, repeating and the page’s only one of its name, so borrow it and never dispose it.
 *
 * Making one takes 15 to 120 ms of work, so a worker does it: every texel is `blank` at first, a loading item meanwhile, and the same texture takes its pixels once they are there. Where that fails, it stays blank.
 */
export default function pixelField(name: PixelFieldName, {anisotropy = 4, blank, height, mipmaps = true, width}: PixelFieldOptions) {
  const known = fields.get(name)
  if (known) {
    return known
  }
  const pixels = new Uint8Array(width * height * blank.length)
  for (const [channel, value] of blank.entries()) {
    for (let index = channel; value && index < pixels.length; index += blank.length) {
      pixels[index] = value
    }
  }
  const field = new DataTexture(pixels, width, height, blank.length === 2 ? RGFormat : RGBAFormat)
  field.name = name
  field.wrapS = RepeatWrapping
  field.wrapT = RepeatWrapping
  field.magFilter = LinearFilter
  field.minFilter = mipmaps ? LinearMipmapLinearFilter : LinearFilter
  field.generateMipmaps = mipmaps
  field.anisotropy = anisotropy
  field.needsUpdate = true
  fields.set(name, field)
  // Without a page, like in unit tests, nothing ever draws it.
  if (typeof document !== 'undefined') {
    trackLoadingPromise(`pixel-field:${name}`, request(name).then(made => {
      field.image.data = made
      field.needsUpdate = true
    })).catch((error: unknown) => {
      console.warn(`The pixel field “${name}” could not be made and stays blank.`, error)
    })
  }
  return field
}

function request(name: PixelFieldName) {
  worker ??= start()
  const answer = Promise.withResolvers<Uint8Array<ArrayBuffer>>()
  requests.set(name, answer)
  worker.postMessage(name)
  return answer.promise
}
/** Starts the worker, which is gone once it has answered every request so far; a later one starts another. */
function start() {
  const started = new Worker(new URL('pixelFields.worker.ts', import.meta.url), {
    type: 'module',
    name: 'pixel-fields',
  })
  const stop = () => {
    started.terminate()
    worker = undefined
  }
  started.addEventListener('message', ({data: {name, pixels}}: MessageEvent<Made>) => {
    requests.get(name)?.resolve(pixels)
    requests.delete(name)
    if (!requests.size) {
      stop()
    }
  })
  started.addEventListener('error', event => {
    for (const {reject} of requests.values()) {
      reject(new Error(event.message))
    }
    requests.clear()
    stop()
  })
  return started
}
