import type {Light} from 'three/webgpu'

import {Object3D} from 'three/webgpu'

/** how often an object joined or left a parent anywhere, so far */
let structure = 0
// three’s add, remove and attach and Fiber’s own insertion announce every change of parent with an `added` or `removed` event on the object that moved, also where the object holds a whole subtree.
// eslint-disable-next-line typescript/unbound-method -- Only called with the object as `this`.
const {dispatchEvent} = Object3D.prototype
Object3D.prototype.dispatchEvent = function (this: Object3D, event: Parameters<Object3D['dispatchEvent']>[0]) {
  if (event.type === 'added' || event.type === 'removed') {
    structure++
  }
  dispatchEvent.call(this, event)
}
const lists = new WeakMap<Object3D, {
  lights: ReadonlyArray<Light>
  structure: number
}>

/**
 * Every light below the root and the root itself if it is one, in the order `traverse` visits them, hidden ones included.
 * The scene holds thousands of objects and a few dozen lights, so the list is kept until an object joins or leaves a parent anywhere, instead of walking the scene for them every frame.
 */
export function sceneLights(root: Object3D) {
  let entry = lists.get(root)
  if (entry?.structure !== structure) {
    const lights: Array<Light> = []
    root.traverse(object => {
      if ((object as Light).isLight) {
        lights.push(object as Light)
      }
    })
    entry = {
      lights,
      structure,
    }
    lists.set(root, entry)
  }
  return entry.lights
}

/** Whether the object and everything above it up to the root are visible, so `traverseVisible` from the root reaches it. */
export function shownIn(object: Object3D, root: Object3D) {
  for (let current: Object3D | null = object; current; current = current.parent) {
    if (!current.visible) {
      return false
    }
    if (current === root) {
      return true
    }
  }
  return false
}
