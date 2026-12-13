// Counts the hues of pictures off the page’s main thread, where reading their pixels back would wait for the GPU, one job after another, see `HueCounter`.
import type {HueOptions, Hues} from './huesOf.ts'

import huesOf from './huesOf.ts'

/** what the counter asks of the worker */
export type HuesJob = {
  id: number
  options?: HueOptions
  /** the picture, which the worker scales to `size` pixels along its longer side unless it is no larger, and closes */
  picture: ImageBitmap
  size: number
}
/** what the worker answers a job with: the picture’s hues, none if it has none to speak of, or why it couldn’t count them */
export type HuesAnswer = {
  error?: string
  hues?: Hues
  id: number
}

/** The hues of the picture, from its pixels. */
function count({options, picture, size}: HuesJob) {
  try {
    const scale = Math.min(1, size / Math.max(picture.width, picture.height))
    const width = Math.max(1, Math.round(picture.width * scale))
    const height = Math.max(1, Math.round(picture.height * scale))
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d', {willReadFrequently: true})
    if (!context) {
      throw new Error('The hues worker got no 2D context to read a picture in.')
    }
    context.imageSmoothingQuality = 'medium'
    context.drawImage(picture, 0, 0, width, height)
    return huesOf(context.getImageData(0, 0, width, height), options)
  } finally {
    picture.close()
  }
}
addEventListener('message', ({data: job}: MessageEvent<HuesJob>) => {
  let answer: HuesAnswer
  try {
    answer = {
      id: job.id,
      hues: count(job),
    }
  } catch (error) {
    answer = {
      id: job.id,
      error: Error.isError(error) ? error.message : String(error),
    }
  }
  postMessage(answer)
})
