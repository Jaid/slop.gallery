import type {Camera} from 'three/webgpu'

import {Vector3} from 'three/webgpu'

/**
 * When the parts of a fusion draw. The portal’s disc redraws the view around it bent by its lens (order 0, or 0.25 and 0.5 with its filling) and its glow adds onto all of it at 1.
 * What draws in between keeps its place: the lens would bend the tethers, the marks and a glass orb by a hand’s breadth, away from what they hold on to, and paint a second orb beside the first. A solid work draws before all of it, so the lens spares it (`held` of `PortalCore`).
 */
export const drawOrder = {
  /** the trails’ marks and the tethers */
  marks: 0.6,
  /** a glass orb in orbit, whose tether ends inside it */
  glass: 0.75,
  /** a glass orb while the disc covers it, as anywhere else */
  covered: 0,
}
const eye = new Vector3
const ahead = new Vector3
const toDisc = new Vector3
const toPoint = new Vector3

/** Whether the camera-facing disc of `radius` meters around `center` covers the point for the camera. */
export function covers(camera: Camera, center: Vector3, radius: number, point: Vector3) {
  camera.getWorldPosition(eye)
  camera.getWorldDirection(ahead)
  toDisc.subVectors(center, eye)
  toPoint.subVectors(point, eye)
  const [near, far] = [toDisc.dot(ahead), toPoint.dot(ahead)]
  return near > 0 && far > near && toPoint.multiplyScalar(near / far).distanceTo(toDisc) < radius
}
