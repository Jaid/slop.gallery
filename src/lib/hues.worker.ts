// Counts the hues of pictures off the main thread, where reading their pixels back would wait for the GPU, one job at a time, see `artworkHues.ts`.
import type {Hues} from './hues.ts'

import {huesOf} from './hues.ts'

/** what the page asks of the worker */
export type HuesJob = {
  id: number
  /** the picture, scaled down already, which the worker closes */
  picture: ImageBitmap
}
/** what the worker answers a job with: the picture’s hues, none if it has none to speak of, or why it couldn’t count them */
export type HuesAnswer = {
  error?: string
  hues?: Hues
  id: number
}

/** The hues of the picture, from its pixels. */
function count(picture: ImageBitmap) {
  try {
    const canvas = new OffscreenCanvas(picture.width, picture.height)
    const context = canvas.getContext('2d', {willReadFrequently: true})
    if (!context) {
      throw new Error('The hues worker got no 2D context to read a picture in.')
    }
    context.drawImage(picture, 0, 0)
    return huesOf(context.getImageData(0, 0, picture.width, picture.height))
  } finally {
    picture.close()
  }
}
addEventListener('message', ({data: {id, picture}}: MessageEvent<HuesJob>) => {
  let answer: HuesAnswer
  try {
    answer = {
      id,
      hues: count(picture),
    }
  } catch (error) {
    answer = {
      id,
      error: Error.isError(error) ? error.message : String(error),
    }
  }
  postMessage(answer)
})
