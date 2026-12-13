// Draws wireframes off the page’s main thread, one job after another, see `WireframePool`.
import type {WireframeOptions} from './parameters.ts'
import type {Pixels, WireframeMask} from './WireframeModule.ts'

import isImageBitmap from './isImageBitmap.ts'
import WireframeModule from './WireframeModule.ts'

/** what the pool asks of a worker */
export type WireframeJob = {
  id: number
  options?: WireframeOptions
  /** an image to scale to `size` along its longer side, which the worker closes, or pixels to draw at their own size */
  picture: ImageBitmap | Pixels
  size: number
}

/** what a worker answers a job with */
export type WireframeAnswer = {
  error?: string
  id: number
  mask?: WireframeMask
  /** how long drawing the mask took, without scaling the picture or the messages */
  milliseconds?: number
}

// Warmed while the page still prepares its first picture, so that its wireframe runs optimized code.
const module = WireframeModule.load().then(wireframes => {
  wireframes.warm()
  return wireframes
})
/** The picture’s pixels, an image scaled to `size` along its longer side. */
function pixelsOf(picture: ImageBitmap | Pixels, size: number): Pixels {
  if (!isImageBitmap(picture)) {
    return picture
  }
  try {
    const scale = size / Math.max(picture.width, picture.height)
    const width = Math.max(1, Math.round(picture.width * scale))
    const height = Math.max(1, Math.round(picture.height * scale))
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d', {willReadFrequently: true})
    if (!context) {
      throw new Error('The wireframe worker got no 2D context to scale a picture in.')
    }
    context.imageSmoothingQuality = 'high'
    context.drawImage(picture, 0, 0, width, height)
    return context.getImageData(0, 0, width, height)
  } finally {
    picture.close()
  }
}
async function run({id, options, picture, size}: WireframeJob): Promise<WireframeAnswer> {
  const pixels = pixelsOf(picture, size)
  const wireframes = await module
  const started = performance.now()
  const mask = wireframes.draw(pixels, options)
  return {
    id,
    mask,
    milliseconds: performance.now() - started,
  }
}
addEventListener('message', ({data: job}: MessageEvent<WireframeJob>) => {
  run(job).then(answer => {
    postMessage(answer, {transfer: [answer.mask!.data.buffer]})
  }).catch((error: unknown) => {
    const answer: WireframeAnswer = {
      id: job.id,
      error: Error.isError(error) ? error.message : String(error),
    }
    postMessage(answer)
  })
})
