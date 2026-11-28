import reencodeImage from '../reencodeImage.ts'

/** the most pixels the longest edge of an image a model gets may have, captions and merges alike; larger images are scaled down to it */
export const maximumModelImageEdge = 2048
/** the file signatures of the image formats every image model takes, each at its offset into the file */
const signatures = {
  'image/png': [[0, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]]],
  'image/jpeg': [[0, [0xFF, 0xD8, 0xFF]]],
  // RIFF, then the size, then WEBP
  'image/webp': [[0, [0x52, 0x49, 0x46, 0x46]], [8, [0x57, 0x45, 0x42, 0x50]]],
} as const satisfies Record<string, ReadonlyArray<readonly [number, ReadonlyArray<number>]>>
export type ModelImageType = keyof typeof signatures
export type ImageSize = {
  height: number
  width: number
}

/** The format of the image by its file signature, if image models take it as it is: PNG, JPEG or WebP. Media types can’t be trusted for this; a JXL served as `image/png` is still a JXL. */
export function modelImageType(bytes: Uint8Array): ModelImageType | undefined {
  return (Object.keys(signatures) as Array<ModelImageType>).find(type => signatures[type].every(([offset, signature]) => signature.every((byte, index) => bytes[offset + index] === byte)))
}

const fourCc = (bytes: Uint8Array, offset: number) => String.fromCodePoint(...bytes.subarray(offset, offset + 4))
/** the size a JPEG’s frame header tells, the first segment of the markers C0–CF that aren’t DHT (C4), JPG (C8) or DAC (CC) */
const jpegSize = (bytes: Uint8Array, view: DataView): ImageSize | undefined => {
  let offset = 2
  while (offset + 9 <= bytes.length) {
    if (bytes[offset] !== 0xFF) {
      return
    }
    const marker = bytes[offset + 1]
    if (marker === 0xFF) {
      // fill byte ahead of a marker
      offset++
      continue
    }
    if (marker === 0x01 || marker >= 0xD0 && marker <= 0xD9) {
      // markers that stand alone, without a length
      offset += 2
      continue
    }
    if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
      return {
        width: view.getUint16(offset + 7),
        height: view.getUint16(offset + 5),
      }
    }
    offset += 2 + view.getUint16(offset + 2)
  }
}
/** the size a WebP’s first chunk tells: the canvas of an extended one (VP8X), or the frame of a lossy (VP8) or lossless (VP8L) one */
const webpSize = (bytes: Uint8Array, view: DataView): ImageSize | undefined => {
  const chunk = fourCc(bytes, 12)
  if (chunk === 'VP8X' && bytes.length >= 30) {
    return {
      width: 1 + (view.getUint32(24, true) & 0xFF_FF_FF),
      height: 1 + (view.getUint32(26, true) >>> 8),
    }
  }
  // the key frame’s start code
  if (chunk === 'VP8 ' && bytes.length >= 30 && bytes[23] === 0x9D && bytes[24] === 0x01 && bytes[25] === 0x2A) {
    return {
      width: view.getUint16(26, true) & 0x3F_FF,
      height: view.getUint16(28, true) & 0x3F_FF,
    }
  }
  // the signature byte, then 14 bits each of width and height minus one
  if (chunk === 'VP8L' && bytes.length >= 25 && bytes[20] === 0x2F) {
    const bits = view.getUint32(21, true)
    return {
      width: 1 + (bits & 0x3F_FF),
      height: 1 + (bits >>> 14 & 0x3F_FF),
    }
  }
}

/** The size in pixels the header of a PNG, JPEG or WebP tells, without decoding it; `undefined` for any other format or a header that can’t be read. A JPEG’s Exif orientation may swap its edges, which leaves its longest one as it is. */
export function modelImageSize(bytes: Uint8Array): ImageSize | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const type = modelImageType(bytes)
  let size: ImageSize | undefined
  if (type === 'image/png') {
    size = bytes.length >= 24 && fourCc(bytes, 12) === 'IHDR' ? {
      width: view.getUint32(16),
      height: view.getUint32(20),
    } : undefined
  } else if (type === 'image/jpeg') {
    size = jpegSize(bytes, view)
  } else if (type === 'image/webp') {
    size = webpSize(bytes, view)
  }
  return size?.width && size.height ? size : undefined
}

/** Whether the image is a PNG, JPEG or WebP whose header tells a size with its longest edge within {@link maximumModelImageEdge}. */
export function fitsModels(bytes: Uint8Array) {
  const size = modelImageSize(bytes)
  return Boolean(size && Math.max(size.width, size.height) <= maximumModelImageEdge)
}

/**
 * The image as a lossy WebP, decoded by the browser, which takes every format the page shows, like JXL and AVIF. It keeps its size unless its longest edge exceeds `maximumEdge`, which scales it down to fit.
 * @param quality from 0 to 1
 */
export async function toWebp(image: Blob, maximumEdge = Infinity, quality = 0.95): Promise<Blob> {
  return reencodeImage(image, 'image/webp', quality, maximumEdge)
}

/** The bytes of the image as an image model takes them: a PNG, JPEG or WebP that fits within {@link maximumModelImageEdge} as it is, anything else, larger or with a header that can’t be read re-encoded to WebP and scaled down to fit. */
export default async function modelImage(image: Blob): Promise<Uint8Array> {
  const bytes = await image.bytes()
  if (fitsModels(bytes)) {
    return bytes
  }
  const reencoded = await toWebp(image, maximumModelImageEdge)
  const encoded = await reencoded.bytes()
  if (!modelImageType(encoded)) {
    throw new Error('An image could not be re-encoded into a format image models take.')
  }
  return encoded
}
