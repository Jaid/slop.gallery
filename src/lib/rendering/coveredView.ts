import {PerspectiveCamera} from 'three/webgpu'

/**
 * Centers the camera’s view on what is left of the canvas while something covers a share of its width from the left, drawing on beneath it: the rest shows what a canvas only that wide would. Returns how to center the view on the whole canvas again.
 * It shifts the camera’s film, since temporal antialiasing sets and clears the view offset, the other way to do it, every frame. The camera’s axis then no longer runs through the middle of the canvas, so whatever aims goes by the camera’s direction.
 */
export function coverView(camera: PerspectiveCamera, share: () => number) {
  // The shift is measured on the film, so it depends on the field of view, the zoom and the aspect ratio, which change any time.
  camera.updateProjectionMatrix = function (this: PerspectiveCamera) {
    this.filmOffset = -this.getFilmWidth() * share() * this.aspect * Math.tan(this.fov * Math.PI / 360) / this.zoom
    PerspectiveCamera.prototype.updateProjectionMatrix.call(this)
  }
  camera.updateProjectionMatrix()
  return () => {
    Reflect.deleteProperty(camera, 'updateProjectionMatrix')
    camera.filmOffset = 0
    camera.updateProjectionMatrix()
  }
}

/** The aspect ratio of the part of the canvas the view is centered on, the whole canvas unless {@link coverView} shifted it, for framing something in full view. */
export function freeAspect({aspect, projectionMatrix}: PerspectiveCamera) {
  return aspect * (1 - Math.abs(projectionMatrix.elements[8]))
}
