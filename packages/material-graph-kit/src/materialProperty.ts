import type {PropertyNode, PropertyType} from './property.ts'

import {MaterialReferenceNode} from 'three/webgpu'

import {neutral, readProperty} from './property.ts'

/**
 * A uniform read from the property `name` of whatever material is being drawn, so materials of one class can share one graph and one pipeline while each draws with values of its own, which may change at any time without compiling anything. A dotted name, like `wood.light`, reads a property of an object the material holds, so a group of uniforms can live on any material.
 *
 * Unlike three’s `materialReference`, it reads a neutral value (black, zero) for a material without the property: three builds a material’s color node into its shadow pass too, where the material being drawn is the pass’ own.
 *
 * Keep the values in objects, like `Color` or `Vector4`: three tells materials apart by whether their numbers are 0, so a number property crossing 0 would rebuild the material.
 */
export default function materialProperty<Kind extends PropertyType>(name: string, type: Kind) {
  return new MaterialPropertyNode(name, type) as unknown as PropertyNode<Kind>
}

/** A uniform the material being drawn holds, or a neutral value for one without it. */
class MaterialPropertyNode extends MaterialReferenceNode {
  private readonly fallback: ReturnType<typeof neutral>

  constructor(property: string, type: PropertyType) {
    super(property, type)
    this.fallback = neutral(type)
    // Three would only make the uniform in the first build, and as it counts toward the key by which three finds the builds of a graph, the second material would build the graph again.
    this.setNodeType(type)
  }

  getValueFromReference(object = this.reference) {
    return readProperty(object, this.properties) ?? this.fallback
  }
}
