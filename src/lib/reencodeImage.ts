/** the media types the browser encodes images to */
export type EncodedImageType = 'image/png' | 'image/webp'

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
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Could not create a 2D canvas context to re-encode an image.')
    }
    context.imageSmoothingQuality = 'high'
    context.drawImage(bitmap, 0, 0, width, height)
    const encoded = await canvas.convertToBlob({
      type,
      quality,
    })
    // Browsers without an encoder for the format silently return PNG.
    if (encoded.type !== type) {
      throw new Error(`The browser could not encode the image as ${type}.`)
    }
    return encoded
  } finally {
    bitmap.close()
  }
}
