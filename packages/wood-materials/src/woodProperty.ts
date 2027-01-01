import type {Node} from 'three/webgpu'

import {materialProperty} from 'material-graph-kit'

/** A uniform of the wood the material being drawn holds, see `WoodUniforms`. */
export function woodProperty(name: string, type: 'color'): Node<'vec3'>
export function woodProperty(name: string, type: 'float'): Node<'float'>
export function woodProperty(name: string, type: 'vec4'): Node<'vec4'>
export function woodProperty(name: string, type: 'color' | 'float' | 'vec4') {
  return materialProperty(`wood.${name}`, type)
}
