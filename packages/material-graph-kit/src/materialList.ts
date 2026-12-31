import type {PropertyNode, PropertyType} from './property.ts'
import type {Material, Node} from 'three/webgpu'

import {uniform, uniformArray} from 'three/tsl'

import {neutral, readProperty} from './property.ts'

/** The uniforms of a list held by the material being drawn. */
export type MaterialList<Kind extends PropertyType> = {
  /** how many entries the material’s list has, to loop over them */
  count: Node<'int'>
  element: (index: Node<'int'>) => PropertyNode<Kind>
}

/**
 * The list in the property `name` of whatever material is being drawn, like the panels of a wall, for graphs that loop over what each material has a different number of. Everything {@link materialProperty} says about its uniform holds for the entries too.
 *
 * Its buffer has room for `capacity` entries, and any beyond that are left out. A material without the property, like the shadow pass’ own, has an empty list.
 */
export default function materialList<Kind extends PropertyType>(name: string, type: Kind, capacity: number): MaterialList<Kind> {
  const path = name.split('.')
  const listOf = (material: Material | null) => (readProperty(material, path) as ReadonlyArray<unknown> | undefined) ?? []
  const blank = neutral(type)
  const entries: Array<unknown> = Array.from({length: capacity}, () => blank)
  // Named after the property, since three otherwise names the buffer after its node, and the shader’s text would change with the number of nodes made before it.
  const array = uniformArray(entries, type).setName(path.join('_')).onObjectUpdate(({material}) => {
    const list = listOf(material)
    for (let i = 0; i < capacity; i++) {
      // A shorter list than that of the material drawn before must not keep the rest of it.
      entries[i] = list[i] ?? blank
    }
  })
  return {
    count: uniform(0, 'int').onObjectUpdate(({material}) => Math.min(listOf(material).length, capacity)),
    element: index => array.element(index) as unknown as PropertyNode<Kind>,
  }
}
