import type {ArtworkTexture} from './loadArtworkTexture.ts'
import type {Hues} from 'absent-hue'
import type {Texture} from 'three/webgpu'

import HueCounter from 'absent-hue'

import {readArtwork} from './loadArtworkTexture.ts'

/** counts the works’ hues in a worker, which starts with the first work */
const counter = new HueCounter
/** the hues of the works counted so far, by the texture of their image */
const counted = new WeakMap<Texture, Promise<Hues | undefined>>

/**
 * The hues of the work whose image the texture holds, see `absent-hue`, or none if it has none to speak of or they couldn’t be counted, counted once per texture on a copy 64 pixels along its longer side.
 * The browser decodes the image and scales the copy, and a worker counts its pixels, so none of it holds up the page.
 */
export default function artworkHues(artwork: ArtworkTexture) {
  let hues = counted.get(artwork)
  if (!hues) {
    hues = readArtwork(artwork, image => counter.count(image)).catch((error: unknown): undefined => {
      console.warn('The work’s hues could not be counted.', error)
    })
    counted.set(artwork, hues)
  }
  return hues
}
