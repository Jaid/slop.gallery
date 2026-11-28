import {fitsModels, maximumModelImageEdge, modelImageType, toWebp} from './modelImage.ts'

/** The image as the model writing its caption gets it: a WebP of at most {@link maximumModelImageEdge} pixels on its longest edge, the image itself where it is one already. */
export default async function captionImage(image: Blob): Promise<Blob> {
  const bytes = await image.bytes()
  if (modelImageType(bytes) === 'image/webp' && fitsModels(bytes)) {
    return image.type === 'image/webp' ? image : new Blob([bytes], {type: 'image/webp'})
  }
  return toWebp(image, maximumModelImageEdge, 0.9)
}
