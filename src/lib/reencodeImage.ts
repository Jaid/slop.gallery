import type {Encoding} from './imageEncoding/draw.ts'

import draw from './imageEncoding/draw.ts'
import offload from './imageEncoding/offload.ts'

/** the media types the browser encodes images to */
export type EncodedImageType = Encoding['type']

/**
 * The image in another format, decoded by the browser, which takes every format the page shows, like JXL and AVIF. It keeps its size unless its longest edge exceeds `maximumEdge`, which scales it down to fit.
 * @param quality from 0 to 1 for a lossy format, which PNG ignores; the browser’s default if left out
 * @param maximumEdge the most pixels its longest edge may have
 */
export default async function reencodeImage(image: Blob, type: EncodedImageType, quality?: number, maximumEdge = Infinity): Promise<Blob> {
  const bitmap = await createImageBitmap(image)
  try {
    const scale = Math.min(1, maximumEdge / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const options: Encoding = {
      width,
      height,
      smoothing: 'high',
      type,
      quality,
    }
    return await (scale < 1 ? offload(bitmap, options) : draw(bitmap, options))
  } finally {
    bitmap.close()
  }
}
