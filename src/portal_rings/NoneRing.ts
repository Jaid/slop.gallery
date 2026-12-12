import {vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {shockwaveLifetime} from './lib/ringNodes.ts'

/** No ring at all: a moment told to draw none sends out no shockwave, for as long as its shockwave would have shown. No seed rolls it. */
export default class NoneRing extends PortalRing {
  readonly description = 'No ring at all: the moment sends out no shockwave.'
  readonly id = 'none'
  /** as long as the shockwave it takes the place of lasts */
  readonly lifetime = shockwaveLifetime
  readonly title = 'None'

  glow() {
    return vec3(0)
  }
}
