import type {ArtworkTexture} from './loadArtworkTexture.ts'
import type {Texture} from 'three/webgpu'
import type {DrawnWireframe, WireframeOptions} from 'wireframe-mask'
import type {WireframeNode} from 'wireframe-mask/three'

import WireframePool, {wireframeDefaults} from 'wireframe-mask'
import {wireframeNode} from 'wireframe-mask/three'

import {readArtwork} from './loadArtworkTexture.ts'
import {trackLoadingPromise} from './loadingItems.ts'
import {telemetry} from './telemetry/index.ts'

/** the longer side of a work’s wireframe in pixels, which the placement preview stretches over the work: fine enough for its lines from across a room, coarse enough to draw in about a tenth of a second */
export const wireframeSize = 1024
/** how many wireframes of a work drawn with different options are kept, the ones asked for last: the placement preview’s and the curator’s gaze’s, and a few more while a review tunes the gaze’s */
export const keptWireframes = 4

type Drawing = {
  readonly controller: AbortController
  /** whether it is drawn or failed, which nothing aborts anymore */
  done: boolean
  readonly promise: Promise<DrawnWireframe>
  /** how many of those waiting for it may still stop waiting, or Infinity once one waits that never will */
  waiting: number
}

/** the wireframes drawn so far, which everything showing the work shares, by the texture of its image and then by every option they were drawn with */
const wireframes = new WeakMap<Texture, Map<string, Drawing>>
let pool: WireframePool | undefined
let lastNode = 0

/**
 * The wireframe of the work whose image the texture holds, drawn with the `options` in a worker once for whatever asks for it with the same options, of which the last {@link keptWireframes} asked for are kept per work. A failure isn’t kept, so the next call tries again.
 * Aborting the `signal` rejects the promise; once everyone who asked for the drawing with a signal aborted it and nobody asked without one, the worker doesn’t draw it, unless it began already.
 */
export function artworkWireframe(artwork: ArtworkTexture, {options, signal}: {
  options?: WireframeOptions
  signal?: AbortSignal
} = {}): Promise<DrawnWireframe> {
  if (signal?.aborted) {
    return Promise.reject(signal.reason)
  }
  let drawings = wireframes.get(artwork)
  if (!drawings) {
    drawings = new Map
    wireframes.set(artwork, drawings)
  }
  const kept = drawings
  // Options left out and the same given as their defaults draw the same.
  const key = JSON.stringify({
    ...wireframeDefaults,
    ...options,
  })
  let drawing = kept.get(key)
  if (drawing) {
    // The one asked for last goes last, which is kept the longest.
    kept.delete(key)
  } else {
    const drawn = draw(artwork, options)
    drawn.promise.catch(() => {
      if (kept.get(key) === drawn) {
        kept.delete(key)
      }
    })
    drawing = drawn
  }
  kept.set(key, drawing)
  for (const old of kept.keys()) {
    if (kept.size <= keptWireframes) {
      break
    }
    kept.delete(old)
  }
  if (!signal) {
    drawing.waiting = Infinity
    return drawing.promise
  }
  const waited = drawing
  return waitFor(waited, signal, () => {
    if (kept.get(key) === waited) {
      kept.delete(key)
    }
  })
}

/**
 * A texture node of the work’s wireframe for a material to light it by, see `wireframeNode`: nothing lit at first, then the wireframe once the worker drew it, swapped in, so the material keeps its pipeline. A loading item until then, which captures wait for. Each node has textures of its own, which disposing it frees.
 */
export default function artworkWireframeNode(artwork: ArtworkTexture): WireframeNode {
  const wireframe = wireframeNode(artworkWireframe(artwork), 'artwork-wireframe')
  return {
    ...wireframe,
    ready: trackLoadingPromise(`wireframe:${++lastNode}`, wireframe.ready.catch((error: unknown) => {
      console.warn('The work’s wireframe could not be drawn; it stays dark.', error)
      return false
    })),
  }
}

/** The drawing for one who waits for it until the `signal` aborts; once nobody waits for it anymore, it aborts the drawing, unless it is done, and has it forgotten. */
async function waitFor(drawing: Drawing, signal: AbortSignal, forget: () => void) {
  drawing.waiting++
  const stopped = Promise.withResolvers<never>()
  const abort = () => {
    stopped.reject(signal.reason)
    if (--drawing.waiting === 0 && !drawing.done) {
      drawing.controller.abort(signal.reason)
      forget()
    }
  }
  signal.addEventListener('abort', abort, {once: true})
  try {
    return await Promise.race([drawing.promise, stopped.promise])
  } finally {
    signal.removeEventListener('abort', abort)
  }
}
/** Has the pool draw the work’s image with the options. */
function draw(artwork: ArtworkTexture, options: WireframeOptions | undefined): Drawing {
  // A single worker, as the player only holds one work at a time, which starts with the first and stays for the page.
  pool ??= new WireframePool({workers: 1})
  const drawer = pool
  const asked = performance.now()
  const controller = new AbortController
  const drawing: Drawing = {
    controller,
    done: false,
    waiting: 0,
    promise: readArtwork(artwork, image => drawer.draw(image, {
      size: wireframeSize,
      options,
      signal: controller.signal,
    })),
  }
  drawing.promise.finally(() => {
    drawing.done = true
  }).then(({height, milliseconds, width}) => {
    telemetry?.event('wireframe.drawn', {
      'wireframe.width': width,
      'wireframe.height': height,
      'wireframe.ms': Math.round(milliseconds),
      'wireframe.wait_ms': Math.round(performance.now() - asked),
    })
  }).catch(() => {
    // Whoever asked for it hears of the failure.
  })
  return drawing
}
