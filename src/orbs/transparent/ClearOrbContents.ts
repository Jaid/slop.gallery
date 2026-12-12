import {float, vec3} from 'three/tsl'

import OrbContents from '../base/OrbContents.ts'

/** Nothing but clear crystal, through which the room shows upside down and squeezed into the ball, sharp, untinted and bent as strongly as by solid glass. */
export default class ClearOrbContents extends OrbContents {
  override readonly ior = 1.5
  readonly name = 'clear'

  fill() {
    return {
      radiance: vec3(0),
      transmittance: float(1),
    }
  }
}
