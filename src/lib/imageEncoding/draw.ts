export type Encoding = {
  /** The opaque ground of an import. Without it, keep the image’s alpha. */
  background?: string
  crop?: readonly [number, number, number, number]
  height: number
  /** where on the canvas the image goes, as x, y, width and height, like in the middle of a letterbox; all of the canvas by default */
  place?: readonly [number, number, number, number]
  quality?: number
  smoothing?: ImageSmoothingQuality
  type: 'image/png' | 'image/webp'
  width: number
}

/** A canvas just for encoding. Keep its pixels on the CPU so convertToBlob doesn’t wait for the gallery’s queued GPU frames. */
export default async function draw(source: CanvasImageSource, {background, crop, height, place, quality, smoothing, type, width}: Encoding) {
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
  const target = place ?? [0, 0, width, height] as const
  if (crop) {
    context.drawImage(source, ...crop, ...target)
  } else {
    context.drawImage(source, ...target)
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
