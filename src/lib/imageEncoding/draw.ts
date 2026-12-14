export type Encoding = {
  /** The opaque ground of an import. Without it, keep the image’s alpha. */
  background?: string
  crop?: readonly [number, number, number, number]
  height: number
  quality?: number
  smoothing?: ImageSmoothingQuality
  type: 'image/png' | 'image/webp'
  width: number
}

/** A canvas just for encoding. Keep its pixels on the CPU so convertToBlob doesn’t wait for the gallery’s queued GPU frames. */
export default async function draw(source: CanvasImageSource, {background, crop, height, quality, smoothing, type, width}: Encoding) {
  const canvas = new OffscreenCanvas(width, height)
  const context = canvas.getContext('2d', {willReadFrequently: true})
  if (!context) {
    throw new Error('Could not create a 2D canvas context to encode an image.')
  }
  if (background) {
    context.fillStyle = background
    context.fillRect(0, 0, width, height)
  }
  if (smoothing) {
    context.imageSmoothingQuality = smoothing
  }
  if (crop) {
    context.drawImage(source, ...crop, 0, 0, width, height)
  } else {
    context.drawImage(source, 0, 0, width, height)
  }
  const encoded = await canvas.convertToBlob({
    type,
    quality,
  })
  if (encoded.type !== type) {
    throw new Error(`The browser could not encode the image as ${type}.`)
  }
  return encoded
}
