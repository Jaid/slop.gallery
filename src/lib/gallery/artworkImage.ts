/** an image with its size in pixels */
export type SizedImage = {
  height: number
  image: Blob
  width: number
}

export async function loadBlob(source: Blob | string) {
  if (source instanceof Blob) {
    return source
  }
  const response = await fetch(source)
  if (!response.ok) {
    throw new Error('The artwork could not be loaded.')
  }
  return response.blob()
}

/** Encodes finished artwork pixels once, at their drawn size. */
export async function canvasImage(canvas: OffscreenCanvas): Promise<SizedImage> {
  return {
    image: await canvas.convertToBlob({
      type: 'image/webp',
      quality: 0.94,
    }),
    width: canvas.width,
    height: canvas.height,
  }
}
