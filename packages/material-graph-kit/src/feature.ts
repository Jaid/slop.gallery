import type {Node} from 'three/webgpu'

import {float, Fn, If} from 'three/tsl'

type Kind = 'float' | 'vec2' | 'vec3' | 'vec4'

/**
 * What a feature of a shared graph adds, built only where `enabled` is above 0, and `fallback` (0 by default) elsewhere.
 *
 * Meant for uniforms every pixel of a draw reads alike, like a material’s own: all of them take the same branch, so materials without the feature pay nothing for it, and derivatives taken inside stay valid.
 */
export default function feature<Type extends Kind = 'float'>(enabled: Node<'float'>, build: () => Node<Type>, fallback?: Node<Type>): Node<Type> {
  // Typed as a float inside: three’s node types only resolve their methods for a known type.
  return Fn(() => {
    const value = ((fallback ?? float(0)) as unknown as Node<'float'>).toVar()
    If(enabled.greaterThan(0), () => {
      value.assign(build())
    })
    return value
  })() as unknown as Node<Type>
}
