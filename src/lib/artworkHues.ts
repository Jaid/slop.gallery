import type {Hues} from 'absent-hue'
import type {Texture} from 'three/webgpu'

import HueCounter from 'absent-hue'

/** counts the works’ hues in a worker, which starts with the first work */
const counter = new HueCounter
/** the hues of the works counted so far, by the texture of their image */
const counted = new WeakMap<Texture, Promise<Hues | undefined>>

/**
 * The hues of the work whose image the texture holds, see `absent-hue`, or none if it has none to speak of or they couldn’t be counted, counted once per texture on a copy 64 pixels along its longer side.
 * The browser scales the copy, and a worker reads its pixels back and counts them, as reading them on the main thread would wait for the GPU to finish what it was given, for up to a frame.
 */
export default function artworkHues(artwork: Texture<HTMLCanvasElement>) {
  let hues = counted.get(artwork)
  if (!hues) {
    hues = counter.count(artwork.image).catch((error: unknown): undefined => {
      console.warn('The work’s hues could not be counted.', error)
    })
    counted.set(artwork, hues)
  }
  return hues
}
