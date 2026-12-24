import type {PortalFrame} from './portalFrame.ts'

import {Vector3} from 'three/webgpu'

const axis = new Vector3
const arm = new Vector3

/** The axis the satellites circle the portal around, against which they turn, so arm × axis leads them. */
export const orbitAxis = ({normal, orbit}: PortalFrame, out: Vector3) => out.fromArray(normal).multiplyScalar(orbit.tilt).setY(orbit.across).normalize()

/** How far halfway a tether from `from`, its satellite, to `to`, the portal, is off the straight line when it bows ahead of the satellite by `share` of its length. Shortening it straightens it. */
export function bowAhead(frame: PortalFrame, from: Vector3, to: Vector3, share: number, out: Vector3) {
  return out.copy(arm.subVectors(from, to).cross(orbitAxis(frame, axis))).multiplyScalar(share)
}
