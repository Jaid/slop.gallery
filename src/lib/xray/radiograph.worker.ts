// Reads the radiographs image models paint into masks off the main thread, one job after another, see `readRadiograph.ts`.
import type {WireframeMask} from 'wireframe-mask'

import {radiographMask} from './radiograph.ts'

/** what the page asks of the worker */
export type RadiographJob = {
  height: number
  id: number
  /** the radiograph as the image model answered it */
  image: Blob
  /** the size of the mask, the work’s shape, which the radiograph is stretched over */
  width: number
}
/** what the worker answers a job with */
export type RadiographAnswer = {
  error?: string
  id: number
  mask?: WireframeMask
}

/** The mask of the radiograph `image`, stretched over `width` × `height` pixels, with its colors as they are encoded, like the image model meant them. */
async function read({height, image, width}: RadiographJob) {
  const bitmap = await createImageBitmap(image, {
    resizeWidth: width,
    resizeHeight: height,
    resizeQuality: 'high',
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  try {
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d', {willReadFrequently: true})
    if (!context) {
      throw new Error('The radiograph worker got no 2D context to read a radiograph in.')
    }
    context.drawImage(bitmap, 0, 0)
    return radiographMask(context.getImageData(0, 0, width, height))
  } finally {
    bitmap.close()
  }
}
addEventListener('message', ({data: job}: MessageEvent<RadiographJob>) => {
  read(job).then(mask => {
    const answer: RadiographAnswer = {
      id: job.id,
      mask,
    }
    postMessage(answer, {transfer: [mask.data.buffer]})
  }).catch((error: unknown) => {
    const answer: RadiographAnswer = {
      id: job.id,
      error: Error.isError(error) ? error.message : String(error),
    }
    postMessage(answer)
  })
})
