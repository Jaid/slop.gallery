import type {Node} from 'three/webgpu'

import {float, sin} from 'three/tsl'

/** The Christmas canvas and its frames share one beat, even if they first come into view at different times. */
export const christmasBlink = {
  tempo: 45,
  softness: 1 / 3,
  /** One beat for either string. */
  get period() {
    return 2 * 60 / this.tempo
  },
}

/** How brightly string A shines along the renderer’s clock. B gets the rest, even over the short handoff. */
export function stringA(clock: Node<'float'>, period: Node<'float'> = float(christmasBlink.period), softness: Node<'float'> = float(christmasBlink.softness)) {
  const soft = softness.max(0.001)
  return sin(clock.mul(Math.PI * 2).div(period)).smoothstep(soft.negate(), soft)
}
