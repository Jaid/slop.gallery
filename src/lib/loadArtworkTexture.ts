import type {Texture} from 'three/webgpu'

import renderCanvasTexture from 'canvas-textures/three'

import decodeImage from './gallery/decodeImage.ts'
import {maximumArtworkEdge} from './gallery/imagePolicy.ts'

/** the texture of an artwork, whose image only tells its size once it is uploaded, see {@link readArtwork} for its pixels */
export type ArtworkTexture = Texture<{
  height: number
  width: number
}>
type ArtworkImage = HTMLCanvasElement | HTMLImageElement | ImageBitmap

/** the image files the artworks’ textures were decoded from, a few hundred kilobytes where their pixels take up ten megabytes */
const files = new WeakMap<Texture, Blob>

/** URL loads can fail while the dev server restarts; never permanently cache that failure. */
export default async function loadArtworkTexture(source: Blob | string, retryDelay = 500): Promise<ArtworkTexture> {
  const attempts = typeof source === 'string' ? 3 : 1
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const response = typeof source === 'string' ? await fetch(source, {signal: AbortSignal.timeout(20_000)}) : null
      if (response && !response.ok && typeof source === 'string') {
        throw new Error(`Artwork image HTTP ${response.status}: ${source}`)
      }
      const file = response ? await response.blob() : source as Blob
      const decoded = await decodeImage(file)
      try {
        const fit = maximumArtworkEdge / Math.max(decoded.width, decoded.height)
        const scale = decoded.vector ? fit : Math.min(1, fit)
        const width = Math.max(1, Math.round(decoded.width * scale))
        const height = Math.max(1, Math.round(decoded.height * scale))
        // Chrome would keep the canvases of all the artworks in VRAM, hundreds of megabytes beside the textures made from them.
        const texture = renderCanvasTexture({
          width,
          height,
          retain: false,
          draw: context => context.drawImage(decoded.source, 0, 0, width, height),
        })
        files.set(texture, file)
        return texture
      } finally {
        decoded.close()
      }
    } catch (error) {
      if (attempt === attempts - 1) {
        throw error
      }
      await new Promise(resolve => setTimeout(resolve, retryDelay * 2 ** attempt))
    }
  }
  throw new Error('Artwork texture could not be loaded.')
}

/** What `read` makes of the pixels of the artwork, decoded anew from its file, as its texture lets go of them once it is uploaded; they are freed as soon as `read` settles. Any other texture, which still holds its image, has that read as it is. */
export async function readArtwork<Result>(artwork: Texture, read: (image: ArtworkImage) => Promise<Result> | Result): Promise<Result> {
  const file = files.get(artwork)
  if (!file) {
    return read(artwork.image as ArtworkImage)
  }
  const decoded = await decodeImage(file)
  try {
    return await read(decoded.source)
  } finally {
    decoded.close()
  }
}
