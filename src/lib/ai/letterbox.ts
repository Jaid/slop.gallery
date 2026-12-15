import type {RatioString} from './imageRatios.ts'
import type {ImageSize} from './modelImage.ts'

import offload from '../imageEncoding/offload.ts'

/** where an image lies on the black canvas shaped like a model’s ratio it is letterboxed onto, in the canvas’s pixels */
export type Letterbox = ImageSize & {
  /** the image, in the middle of the canvas */
  image: ImageSize & {
    left: number
    top: number
  }
}

/** The smallest canvas shaped like `ratio` that holds an image of `width` × `height` pixels, with the image in its middle, or `undefined` for an image that has the ratio already, to within a pixel. */
export function letterboxOf({width, height}: ImageSize, ratio: RatioString): Letterbox | undefined {
  const [across, down] = ratio.split(':').map(Number)
  const canvasWidth = Math.max(width, Math.round(height * across / down))
  const canvasHeight = Math.max(height, Math.round(width * down / across))
  if (canvasWidth - width <= 1 && canvasHeight - height <= 1) {
    return
  }
  return {
    width: canvasWidth,
    height: canvasHeight,
    image: {
      left: Math.floor((canvasWidth - width) / 2),
      top: Math.floor((canvasHeight - height) / 2),
      width,
      height,
    },
  }
}

/** `image` in the middle of the black canvas of `box`, as a WebP, encoded off the main thread. */
export async function letterbox(image: Blob, box: Letterbox, quality = 0.9): Promise<Blob> {
  const bitmap = await createImageBitmap(image)
  try {
    const {height, left, top, width} = box.image
    return await offload(bitmap, {
      width: box.width,
      height: box.height,
      background: '#000',
      place: [left, top, width, height],
      type: 'image/webp',
      quality,
    })
  } finally {
    bitmap.close()
  }
}

/** The part of `answer`, a model’s image of the canvas of `box` at whatever size it drew it, where the image lay on the canvas, at the answer’s own resolution, as a PNG encoded off the main thread: what the model made of the image itself. */
export async function unletterbox(answer: Blob, box: Letterbox): Promise<Blob> {
  const bitmap = await createImageBitmap(answer)
  try {
    const scaleX = bitmap.width / box.width
    const scaleY = bitmap.height / box.height
    const left = Math.min(bitmap.width - 1, Math.round(box.image.left * scaleX))
    const top = Math.min(bitmap.height - 1, Math.round(box.image.top * scaleY))
    const width = Math.min(bitmap.width - left, Math.max(1, Math.round(box.image.width * scaleX)))
    const height = Math.min(bitmap.height - top, Math.max(1, Math.round(box.image.height * scaleY)))
    return await offload(bitmap, {
      width,
      height,
      crop: [left, top, width, height],
      type: 'image/png',
    })
  } finally {
    bitmap.close()
  }
}
