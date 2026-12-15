// Reads a work’s light map off the main thread, one job at a time, see `blinkingLights.ts`.
import type {Pixels} from '../lib/imageMaps.ts'
import type {LightReading} from './lightMap.ts'

import {readingSettings, readLightMap} from './lightMap.ts'

/** what the page asks of the worker */
export type LightMapJob = {
  id: number
  /** the light map as the image model answered it */
  lightMap: Blob
  /** the work’s image as its texture holds it, which the light map is read at the size of */
  picture: ImageBitmap
}
/** what the worker answers a job with */
export type LightMapAnswer = {
  error?: string
  id: number
  reading?: LightReading
}

/** The pixels of `image`, drawn at `width` × `height` if given, else at its own size; colors as they are encoded, without color management, like the image model meant them. */
async function decode(image: Blob | ImageBitmap, size?: {
  height: number
  width: number
}): Promise<Pixels> {
  const bitmap = image instanceof Blob ? await createImageBitmap(image, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  }) : image
  try {
    const width = size?.width ?? bitmap.width
    const height = size?.height ?? bitmap.height
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d', {willReadFrequently: true})!
    context.imageSmoothingQuality = 'high'
    context.drawImage(bitmap, 0, 0, width, height)
    return {
      data: context.getImageData(0, 0, width, height).data,
      width,
      height,
    }
  } finally {
    bitmap.close()
  }
}
/** The light map read at the size of the picture. */
async function read(picture: ImageBitmap, lightMap: Blob) {
  const pixels = await decode(picture)
  return readLightMap(pixels, await decode(lightMap, pixels), readingSettings)
}
addEventListener('message', ({data: {id, lightMap, picture}}: MessageEvent<LightMapJob>) => {
  read(picture, lightMap).then(reading => {
    const answer: LightMapAnswer = {
      id,
      reading,
    }
    postMessage(answer, {transfer: reading.textures ? Object.values(reading.textures).map(texture => texture.buffer) : []})
  }).catch((error: unknown) => {
    const answer: LightMapAnswer = {
      id,
      error: Error.isError(error) ? error.message : String(error),
    }
    postMessage(answer)
  })
})
