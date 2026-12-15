import {modelImageSize, modelImageType, toWebp} from './modelImage.ts'

/** the most pixels the longest edge of the image a model paints an X-ray of may have, as fine as the radiograph’s mask: Muse took a median 17.5 s for a 1024 px image of a work and 25.7 s for a 2048 px one, with X-rays alike (3 rounds each, 15.12.2026) */
export const xrayImageEdge = 1024

/** The image as the model painting its X-ray gets it: a WebP of at most {@link xrayImageEdge} pixels on its longest edge, the image itself where it is one already. */
export default async function xrayImage(image: Blob): Promise<Blob> {
  const bytes = await image.bytes()
  const size = modelImageSize(bytes)
  if (modelImageType(bytes) === 'image/webp' && size && Math.max(size.width, size.height) <= xrayImageEdge) {
    return image.type === 'image/webp' ? image : new Blob([bytes], {type: 'image/webp'})
  }
  return toWebp(image, xrayImageEdge, 0.9)
}
