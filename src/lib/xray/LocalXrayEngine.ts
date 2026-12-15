import type {XrayedWork, XrayRequest} from './base/XrayEngine.ts'

import artworkWireframeNode, {artworkWireframe} from '../artworkWireframes.ts'
import {XrayEngine} from './base/XrayEngine.ts'

/** Draws a work’s wireframe as its X-ray, in a worker of `wireframe-mask` that starts with the first one, in about a tenth of a second (`?xray_engine=local`, the default), see `artworkWireframes.ts`. */
export class LocalXrayEngine extends XrayEngine {
  readonly id = 'local'
  readonly look = 'wireframe'

  /** the wireframe with the package’s defaults, a loading item until it is drawn, which captures wait for */
  node({artwork}: XrayedWork) {
    return artworkWireframeNode(artwork)
  }

  /** the wireframe drawn with the request’s options, which the last few asked for per work are kept with */
  xray({artwork}: XrayedWork, {signal, wireframe}: XrayRequest = {}) {
    return artworkWireframe(artwork, {
      options: wireframe,
      signal,
    })
  }
}
