import type {Node} from 'three/webgpu'

import {Color, Vector2, Vector3, Vector4} from 'three/webgpu'

export type PropertyType = 'color' | 'float' | 'vec2' | 'vec3' | 'vec4'
export type PropertyNode<Kind extends PropertyType> = Node<Kind extends 'color' ? 'vec3' : Kind>

/** What a uniform reads for a material without the property: black, zero or what three starts a vector with, which for a `Vector4` is (0, 0, 0, 1). */
export const neutral = (type: PropertyType) => {
  switch (type) {
    case 'color': {
      return new Color
    }
    case 'vec2': {
      return new Vector2
    }
    case 'vec3': {
      return new Vector3
    }
    case 'vec4': {
      return new Vector4
    }
    case 'float': {
      return 0
    }
  }
}
/** What lies in `object` at the end of a path of properties, or nothing where the path breaks off. */
export const readProperty = (object: unknown, path: ReadonlyArray<string>) => {
  let value = object
  for (const key of path) {
    value = (value as Record<string, unknown> | null | undefined)?.[key]
  }
  return value
}
