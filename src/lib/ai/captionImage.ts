/** the longest edge of the image a caption is written about, which is plenty to tell what it shows */
const maximumEdge = 768

/** The image as the model writing its caption gets it: a WebP of at most {@link maximumEdge} pixels on its longest edge, the image itself where it is one already. */
export default async function captionImage(image: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(image)
  try {
    const scale = Math.min(1, maximumEdge / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && image.type === 'image/webp') {
      return image
    }
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('Could not create a 2D canvas context for the caption image.')
    }
    context.imageSmoothingQuality = 'high'
    context.drawImage(bitmap, 0, 0, width, height)
    return await canvas.convertToBlob({
      type: 'image/webp',
      quality: 0.9,
    })
  } finally {
    bitmap.close()
  }
}
