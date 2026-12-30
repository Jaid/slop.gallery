import type {ArtworkTexture} from '../../loadArtworkTexture.ts'
import type {XrayEngineId} from '../xrayEngineParameter.ts'
import type {WireframeMask, WireframeOptions} from 'wireframe-mask'
import type {WireframeNode} from 'wireframe-mask/three'

/** a work to see through, as whatever shows it has it */
export type XrayedWork = {
  /** its image as the texture the artworks share holds it, whose shape its X-ray takes */
  artwork: ArtworkTexture
  /** where its image comes from, which an image model gets */
  source: Blob | string
}
/** what an X-ray shows, which decides how brightly it glows: the sparse lines of a wireframe, or a radiograph, which glows all over */
export type XrayLook = 'radiograph' | 'wireframe'
export type XrayRequest = {
  /** stops waiting for the X-ray as it aborts */
  signal?: AbortSignal
  /** the options of `wireframe-mask` to draw a wireframe with, like the curator’s gaze’s own, which only an engine drawing wireframes takes */
  wireframe?: WireframeOptions
}
/** what paints X-rays for an engine asking AI for them: the gallery’s director, while its settings last */
export type XrayPainter = {
  /** whether it paints at all, as AI is on and its backend can be reached */
  readonly usingAi: boolean
  /** Paints the X-ray of a work whose image comes from `source`, shaped like `aspect` (width divided by height), giving up once `signal` aborts. */
  xray: (source: Blob | string, aspect: number, signal?: AbortSignal) => Promise<Blob>
}

/** what letting go of a painter does where an engine never kept it */
const letGo = () => {}

/**
 * What makes the X-rays of works, which the curator’s eye shows in the spot it looks at and the placement preview over all of the work’s image, as the page’s `?xray_engine` picks it: an 8-bit mask of how brightly each pixel glows, in the work’s shape and 1024 px along its longer side, shared by everything showing the work.
 */
export abstract class XrayEngine {
  abstract readonly id: XrayEngineId
  /** what its X-rays show */
  abstract readonly look: XrayLook

  /** Takes the AI that paints X-rays until the returned function lets go of it; only an engine that asks AI for them keeps it. */
  attach(_painter: XrayPainter): () => void {
    return letGo
  }

  /** Starts making the X-ray of a work whose image comes from `source`, `width` by `height` in any unit, as only their ratio counts, ahead of whatever shows it, like a fusion’s result as it flips out of its portal, for whoever asks for it next; only an engine taking a while to make one starts at all. */
  foresee(_source: Blob | string, _width: number, _height: number) {}

  /** A texture node of the work’s X-ray for a material to light it by, see `wireframeNode`: nothing lit at first, then the X-ray, swapped in, so the material keeps its pipeline; `ready` tells whether it shows, never failing. Each node has textures of its own, which disposing it frees. */
  abstract node(work: XrayedWork): WireframeNode

  /** A node of the work’s X-ray as a preparation draws it (`load_placement`), made the engine’s way as far as that costs nothing, so drawing it compiles the pipelines a real one needs and starts the worker it comes from; the work’s real X-ray by default, see {@link node}. */
  prepare(work: XrayedWork): WireframeNode {
    return this.node(work)
  }

  /** The work’s X-ray, which rejects once the `signal` aborts, or if it can’t be made. */
  abstract xray(work: XrayedWork, request?: XrayRequest): Promise<WireframeMask>
}
