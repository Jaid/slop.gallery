import type {PixelFieldName} from './makers.ts'
import type {Wrapping} from 'three/webgpu'

import {DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, RGFormat, SRGBColorSpace} from 'three/webgpu'

import {trackLoadingPromise} from '#src/lib/loadingItems.ts'

type PixelFieldOptions = {
  anisotropy?: number
  /** what every texel holds until the field is made, two or four bytes, which are its channels */
  blank: ReadonlyArray<number>
  /** whether it is a picture in sRGB instead of plain numbers */
  color?: boolean
  height: number
  /** whether it is filtered down a mip chain, true by default */
  mipmaps?: boolean
  width: number
  /** what lies beyond its top and its bottom, the field over again by default */
  wrapT?: Wrapping
}
type Made = {
  name: PixelFieldName
  pixels: Uint8Array<ArrayBuffer>
}

const fields = new Map<PixelFieldName, DataTexture>
const requests = new Map<PixelFieldName, PromiseWithResolvers<Uint8Array<ArrayBuffer>>>
let worker: Worker | undefined
/**
 * A tileable texture for a shader, like noise, scratches, a stamped relief or a painting, computed instead of downloaded: linear, repeating and the page’s only one of its name, so borrow it and never dispose it.
 *
 * Making one takes 15 to 120 ms of work, so a worker does it: every texel is `blank` at first, a loading item meanwhile, and the same texture takes its pixels once they are there, letting go of them as soon as they are uploaded. Where that fails, it stays blank.
 */
export default function pixelField(name: PixelFieldName, {anisotropy = 4, blank, color = false, height, mipmaps = true, width, wrapT = RepeatWrapping}: PixelFieldOptions) {
  const known = fields.get(name)
  if (known) {
    return known
  }
  const pixels = new Uint8Array(width * height * blank.length)
  // Whole texels at a time, as the largest field has five million of them, the first channel in the lowest byte.
  const Texels = blank.length === 2 ? Uint16Array : Uint32Array
  const texels = new Texels(pixels.buffer, pixels.byteOffset, width * height)
  texels.fill(blank.reduceRight((sum, channel) => sum * 256 + channel, 0))
  const field = new DataTexture(pixels, width, height, blank.length === 2 ? RGFormat : RGBAFormat)
  field.name = name
  field.wrapS = RepeatWrapping
  field.wrapT = wrapT
  field.colorSpace = color ? SRGBColorSpace : NoColorSpace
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
      field.onUpdate = () => {
        field.image.data = null
        field.onUpdate = null
      }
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
