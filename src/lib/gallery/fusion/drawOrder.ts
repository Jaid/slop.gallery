import type {Camera} from 'three/webgpu'

import {Vector3} from 'three/webgpu'

/**
 * When the parts of a fusion draw. The portal’s disc redraws the view around it bent by its lens and its glow adds onto all of it at 1.
 * What draws in between keeps its place: the lens would bend the tethers, the marks and a glass orb by a hand’s breadth, away from what they hold on to, and paint a second orb beside the first. A solid work draws before all of it, so the lens spares it (`held` of `PortalCore`) and shows the wall behind it instead where it would show it a second time.
 */
export const drawOrder = {
  /** the copy of the room alone, see `Backdrop`, after everything opaque of it at 0 */
  backdrop: 0.1,
  /** the solid things in orbit, with whatever is transparent about them, like the fuzz of a woolen frame */
  solid: 0.2,
  /** the portal’s disc and its lens, whether or not a filling follows it */
  disc: 0.25,
  /** what paints an orb’s contents over the disc */
  filling: 0.5,
  /** the trails’ marks and the tethers */
  marks: 0.6,
  /** a glass orb in orbit, whose tether ends inside it */
  glass: 0.75,
  /** the paint a portal opens in, while it gathers and nothing bends the room yet: what flows in front of a glass orb covers it, and what is behind it stays behind */
  pigment: 0.9,
  /** a glass orb while the disc covers it, as anywhere else */
  covered: 0,
  /** the grains of a portal ring that lie over what its glow covers */
  over: 1.1,
  /** the ball of that paint once the singularity tore open in it, before the room’s warp at −1, which bends it along */
  swallowed: -1.5,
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
