import {blackShare, rolesOf} from './lightMap.ts'

/** how many pixels wide an answer’s image is glanced at to tell a light map from a picture */
const glanceWidth = 256

/** The share of nearly black pixels of `image` (see `blackShare`), glanced at {@link glanceWidth} pixels wide, laid over black. */
export async function blackShareOf(image: Blob) {
  const bitmap = await createImageBitmap(image, {
    resizeWidth: glanceWidth,
    resizeQuality: 'medium',
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  try {
    const {width, height} = bitmap
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d', {willReadFrequently: true})!
    context.drawImage(bitmap, 0, 0)
    return blackShare({
      data: context.getImageData(0, 0, width, height).data,
      width,
      height,
    })
  } finally {
    bitmap.close()
  }
}

/**
 * The images an image model answered a fusion with, sorted into the result’s picture and the light map it drew along with it, if any, like a Christmas Orb’s fusion asks for (see `rolesOf`). A single image is the picture, unlooked at.
 * @param shareOf tells each image’s share of nearly black pixels
 */
export default async function answerRoles(images: ReadonlyArray<Blob>, shareOf: (image: Blob) => Promise<number> = blackShareOf): Promise<{
  lightMap?: Blob
  picture: Blob
}> {
  if (!images.length) {
    throw new TypeError('The image model answered without an image.')
  }
  if (images.length === 1) {
    return {picture: images[0]}
  }
  // One that can’t be decoded is no light map; should it be the picture, encoding it fails like any undecodable answer.
  const shares = await Promise.all(images.map(image => shareOf(image).catch(() => 0)))
  const {map, picture} = rolesOf(shares)
  return {
    picture: images[picture],
    ...map === -1 ? {} : {lightMap: images[map]},
  }
}
