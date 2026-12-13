import type {Texture} from 'three/webgpu'
import type {DrawnWireframe} from 'wireframe-mask'
import type {WireframeNode} from 'wireframe-mask/three'

import WireframePool from 'wireframe-mask'
import {wireframeNode} from 'wireframe-mask/three'

import {trackLoadingPromise} from './loadingItems.ts'
import {telemetry} from './telemetry/index.ts'

/** the longer side of a work’s wireframe in pixels, which the placement preview stretches over the work: fine enough for its lines from across a room, coarse enough to draw in about a tenth of a second */
export const wireframeSize = 1024

/** the wireframes drawn so far, which everything showing the work shares, by the texture of its image */
const wireframes = new WeakMap<Texture, Promise<DrawnWireframe>>
let pool: WireframePool | undefined
let lastNode = 0

/** The wireframe of the work whose image the texture holds, drawn once in a worker for whatever shows it. A failure isn’t kept, so the next call tries again. */
export function artworkWireframe(artwork: Texture<HTMLCanvasElement>) {
  let wireframe = wireframes.get(artwork)
  if (wireframe) {
    return wireframe
  }
  // A single worker, as the player only holds one work at a time, which starts with the first and stays for the page.
  pool ??= new WireframePool({workers: 1})
  const asked = performance.now()
  wireframe = pool.draw(artwork.image, {size: wireframeSize})
  wireframes.set(artwork, wireframe)
  void wireframe.then(({height, milliseconds, width}) => {
    telemetry?.event('wireframe.drawn', {
      'wireframe.width': width,
      'wireframe.height': height,
      'wireframe.ms': Math.round(milliseconds),
      'wireframe.wait_ms': Math.round(performance.now() - asked),
    })
  }).catch(() => {
    if (wireframes.get(artwork) === wireframe) {
      wireframes.delete(artwork)
    }
  })
  return wireframe
}

/**
 * A texture node of the work’s wireframe for a material to light it by, see `wireframeNode`: nothing lit at first, then the wireframe once the worker drew it, swapped in, so the material keeps its pipeline. A loading item until then, which captures wait for. Each node has textures of its own, which disposing it frees.
 */
export default function artworkWireframeNode(artwork: Texture<HTMLCanvasElement>): WireframeNode {
  const wireframe = wireframeNode(artworkWireframe(artwork), 'artwork-wireframe')
  return {
    ...wireframe,
    ready: trackLoadingPromise(`wireframe:${++lastNode}`, wireframe.ready.catch((error: unknown) => {
      console.warn('The work’s wireframe could not be drawn; it stays dark.', error)
      return false
    })),
  }
}
