import {array, color} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {frameSurface} from '../materials/frameAttributes.ts'
import frameStudio from '../materials/frameStudio.ts'
import {icings} from './designs.ts'

/** Sprinkles that rolled off a cookie, by the seed of each. */
export default class SprinkleMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.6,
      roughness: 0.5,
    })
    const {reach: seed} = frameSurface()
    const colors = array([icings.red, icings.green, icings.white, icings.red, icings.green].map(tone => color(tone).rgb))
    this.colorNode = colors.element(seed.round().mod(5).toInt())
  }
}
