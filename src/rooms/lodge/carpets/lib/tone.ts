import type {Node} from 'three/webgpu'

import {vec3} from 'three/tsl'
import {Color} from 'three/webgpu'

/** A dye given as 0xRRGGBB, in the linear light shaders calculate in. */
export default function tone(hex: number): Node<'vec3'> {
  const {r, g, b} = new Color(hex)
  return vec3(r, g, b)
}
