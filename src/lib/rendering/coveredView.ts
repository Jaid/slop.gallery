import type {Camera} from 'three/webgpu'

import {PerspectiveCamera} from 'three/webgpu'

/** how much of the canvas something covers from each of its sides, as shares of the canvas’s width or height, nothing where left out */
export type CoveredShares = {
  bottom?: number
  left?: number
  right?: number
  top?: number
}

const covers = new WeakMap<Camera, () => CoveredShares>

/**
 * Centers the camera’s view on what is left of the canvas while panels cover it from its sides, drawing on beneath them: the rest shows what a canvas only that large would, at the same scale. Returns how to give the view the whole canvas again.
 * The shares are read whenever the projection updates, so call the camera’s `updateProjectionMatrix()` once they change without the canvas changing its size.
 * It moves the projection itself, since a view offset, the other way to do it, gives the camera the aspect ratio of the free part instead of the canvas’s. The camera’s axis then no longer runs through the middle of the canvas, so whatever aims goes by the camera’s direction.
 */
export function coverView(camera: PerspectiveCamera, covered: () => CoveredShares) {
  covers.set(camera, covered)
  camera.updateProjectionMatrix = function (this: PerspectiveCamera) {
    const {top = 0, bottom = 0, left = 0, right = 0} = covered()
    const {zoom} = this
    // The field of view spans the free height alone, so the whole canvas sees that much more.
    this.zoom = zoom * (1 - bottom - top)
    PerspectiveCamera.prototype.updateProjectionMatrix.call(this)
    this.zoom = zoom
    const {elements} = this.projectionMatrix
    elements[8] -= left - right
    elements[9] -= bottom - top
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert()
  }
  camera.updateProjectionMatrix()
  return () => {
    covers.delete(camera)
    Reflect.deleteProperty(camera, 'updateProjectionMatrix')
    camera.updateProjectionMatrix()
  }
}

/** The part of the canvas the view is centered on, the whole canvas unless {@link coverView} covers some of it: its middle in UV, from the top left, and its width and height as shares of the canvas’s. */
export function freeView(camera: Camera) {
  const {top = 0, bottom = 0, left = 0, right = 0} = covers.get(camera)?.() ?? {}
  return {
    height: 1 - bottom - top,
    width: 1 - left - right,
    x: (1 + left - right) / 2,
    y: (1 + top - bottom) / 2,
  }
}

/** The aspect ratio of the {@link freeView}, for framing something in full view. */
export function freeAspect(camera: PerspectiveCamera) {
  const {width, height} = freeView(camera)
  return camera.aspect * width / height
}
