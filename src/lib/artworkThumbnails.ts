import type {ArtworkCrop} from './gallery/artworkCrop.ts'
import type {Portrait} from './gallery/types.ts'
import type {Encoding} from './imageEncoding/draw.ts'

import {loadBlob} from './gallery/actions.ts'
import {cropSquare} from './gallery/artworkCrop.ts'
import draw from './imageEncoding/draw.ts'
import offload from './imageEncoding/offload.ts'
import {peekArtworkImage} from './useArtworkTexture.ts'

/** what makes the small image of an artwork */
export type ThumbnailMaker = (source: Source, crop?: ArtworkCrop) => Promise<Blob>
/** what finds an artwork already decoded, or undefined where it isn’t */
export type DecodedArtworkLookup = (source: Source) => DecodedImage | undefined
type DecodedImage = HTMLCanvasElement | ImageBitmap
type Source = Blob | string
type Entry = {
  promise: Promise<string>
  url?: string
}

/** the length of a thumbnail’s sides in pixels, enough for a cell of the collection’s grid on a dense screen */
export const thumbnailSize = 320

/**
 * The artwork’s thumbnail: draw a borrowed image in place, transferring only a bitmap decoded just for the thumbnail.
 * @param decoded finds the artwork already decoded, in the textures the artworks share by default; it is only looked at, never loaded or held
 */
export async function makeThumbnail(source: Source, crop?: ArtworkCrop, decoded: DecodedArtworkLookup = peekArtworkImage) {
  const image = decoded(source)
  if (image) {
    return draw(image, thumbnailEncoding(image, crop))
  }
  const bitmap = await createImageBitmap(await loadBlob(source))
  try {
    return await offload(bitmap, thumbnailEncoding(bitmap, crop))
  } finally {
    bitmap.close()
  }
}

/** The work’s square, scaled down to at most {@link thumbnailSize} on each side, as a small WebP. */
function thumbnailEncoding(image: DecodedImage, crop?: ArtworkCrop): Encoding {
  const {left, top, side} = cropSquare(image, crop)
  const size = Math.min(Math.round(side), thumbnailSize)
  return {
    crop: [left, top, side, side],
    width: size,
    height: size,
    smoothing: 'high',
    type: 'image/webp',
    quality: 0.9,
  }
}

/**
 * Small images of artworks as object URLs, made once per source and crop and kept until {@link retain} lets go of them. A decision can arrive while the middle square is still being made.
 */
export class ArtworkThumbnails {
  private readonly entries = new Map<Source, Map<ArtworkCrop | undefined, Entry>>
  constructor(private readonly make: ThumbnailMaker = makeThumbnail) {}

  /** how many thumbnails are kept, made or still being made */
  get size() {
    return this.entries.values().reduce((total, crops) => total + crops.size, 0)
  }

  /** The URL of the artwork’s thumbnail, made on the first call. A failure isn’t kept, so the next call tries again. */
  get(source: Source, crop?: ArtworkCrop): Promise<string> {
    const crops = this.entries.getOrInsertComputed(source, () => new Map)
    const known = crops.get(crop)
    if (known) {
      return known.promise
    }
    const entry: Entry = {
      promise: this.make(source, crop).then(image => {
        const url = URL.createObjectURL(image)
        // Let go of while it was being made.
        if (crops.get(crop) === entry) {
          entry.url = url
        } else {
          URL.revokeObjectURL(url)
        }
        return url
      }),
    }
    crops.set(crop, entry)
    entry.promise.catch(() => {
      if (crops.get(crop) === entry) {
        crops.delete(crop)
        if (!crops.size) {
          this.entries.delete(source)
        }
      }
    })
    return entry.promise
  }

  /** The URL of the artwork’s thumbnail if it is already made, without making it. */
  peek(source: Source, crop?: ArtworkCrop) {
    return this.entries.get(source)?.get(crop)?.url
  }

  /** Lets go of every thumbnail but those of the artworks given, like the ones still in the collection, and frees their images. */
  retain(works: Iterable<Pick<Portrait, 'crop' | 'source'>>) {
    const kept = new Set(Iterator.from(works).map(({source, crop}) => this.entries.get(source)?.get(crop)))
    for (const [source, crops] of this.entries) {
      for (const [crop, entry] of crops) {
        if (kept.has(entry)) {
          continue
        }
        crops.delete(crop)
        if (entry.url) {
          URL.revokeObjectURL(entry.url)
        }
      }
      if (!crops.size) {
        this.entries.delete(source)
      }
    }
  }
}

/** the thumbnails of the collection’s artworks */
const artworkThumbnails = new ArtworkThumbnails

export default artworkThumbnails
