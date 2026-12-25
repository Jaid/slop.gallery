import type {PortalFrame} from './portalFrame.ts'
import type {FusionTiming} from './timing.ts'

import {smoothstep} from 'math'
import {Quaternion, Vector3} from 'three/webgpu'

import feel from './feel.ts'
import {introClock, introSeconds, whirled, whirlRate} from './intro.ts'

export const turn = Math.PI * 2
/** The kick rounds off here. Its brief angular lead and its much longer radial drift then settle independently. */
const rounded = 0.075
const center = new Vector3
const arm = new Vector3
const normal = new Vector3
const roll = new Quaternion
const forward = new Vector3(0, 0, 1)
/** Distance covered braking from full speed to rest, with a smooth start and end to the braking. The area under the speed curve is ½. */
const coast = (x: number) => x - x ** 4 * (2.5 - 3 * x + x * x)

/** Carry exactly one more turn through the landing. Preserve the velocity at release, stretching the deceleration instead of starting another spin on the beat. */
export function overrun(elapsed: number, timing: FusionTiming) {
  const {rhythm} = timing
  const release = introSeconds(rhythm.release, timing)
  if (elapsed <= release) {
    return 0
  }
  const speed = whirlRate(release, timing)
  const original = whirled(rhythm.landing, rhythm) - whirled(rhythm.release, rhythm)
  const seconds = 2 * (original + turn) / speed
  const progress = (elapsed - release) / seconds
  if (progress >= 1) {
    return turn
  }
  const already = whirled(introClock(elapsed, timing), rhythm) - whirled(rhythm.release, rhythm)
  return speed * seconds * coast(progress) - already
}

/** Push along the incoming heading only briefly, giving back the extra phase while still turning fast. */
export function phaseLead(after: number, kick: number) {
  return kick * 0.4 * (1 - Math.max(0, 1 - after / 0.09) ** 3) * (1 - smoothstep(rounded, 0.28, after))
}
/** Stay wide past the extra lap. Ease the distance off the moving orbit through the lull, arriving with no inward speed. */
export function swingWide(frame: PortalFrame, timing: FusionTiming, point: Vector3, after: number, angle: number, recovery: number, clearance: number) {
  center.fromArray(frame.center)
  normal.fromArray(frame.normal)
  arm.subVectors(point, center)
  const reach = feel.landingKick / arm.length()
  const outward = after < rounded ? tangentRun(angle - overrun(timing.intro, timing) + after * feel.orbitSpeed, reach) : reach * (1 - smoothstep(rounded, recovery, after))
  point.addScaledVector(arm, freeReach(frame, arm, outward, clearance))
}
/** Tip the artwork with the slingshot until the extra turn has slowed. */
export function bank(facing: Quaternion, loose: number, braking: number) {
  facing.multiply(roll.setFromAxisAngle(forward, -0.75 * smoothstep(0, 0.6, loose) * (1 - braking)))
}

/** Limit the extra reach smoothly where the orbit nearly touches the wall, floor or ceiling. Only the extra motion is trimmed. */
function fit(wanted: number, room: number) {
  if (room <= 0) {
    return 0
  }
  if (wanted <= 0.65 * room) {
    return wanted
  }
  return room * (1 - 0.35 * Math.exp((0.65 - wanted / room) / 0.35))
}
/**
 * Leave the ellipse on its exact tangent. For any ellipse E about the origin, E(a + d) / cos(d) = E(a) + tan(d) E′(a).
 * So the current arm, lengthened by that factor, flies straight from the landing position in its incoming direction, including the tilt and depth of the orbit. Round the turn into a wider arc before the tangent can run away, then coast back in.
 */
function tangentRun(angle: number, reach: number) {
  // Follow the line exactly to 80% of the limiting angle, then taper its outward velocity to zero over the next 40%.
  const limit = Math.acos(1 / (1 + reach))
  const t = angle / limit
  const eased = t < 0.8 ? t : 1 - Math.max(0, 1.2 - t) ** 2 / 0.8
  return 1 / Math.cos(eased * limit) - 1
}
/** Fit the extra distance to the room on top of the orbit’s own wall-plane knock. */
function freeReach(frame: PortalFrame, radial: Vector3, reach: number, clearance: number) {
  const depth = radial.dot(normal)
  if (depth < 0) {
    reach = fit(reach, (frame.wall - clearance) / -depth - 1)
  }
  if (radial.y < 0) {
    reach = fit(reach, (frame.center[1] - frame.floor - clearance) / -radial.y - 1)
  } else if (frame.ceiling !== undefined && radial.y > 0) {
    reach = fit(reach, (frame.ceiling - frame.center[1] - clearance) / radial.y - 1)
  }
  return reach
}
