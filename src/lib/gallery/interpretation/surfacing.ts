import type {GazedWork} from './Gaze.ts'
import type GazeRipple from './GazeRipple.ts'
import type {Object3D, Vector3Like} from 'three/webgpu'

import {clamp, lerp} from 'math'
import {Matrix4, Quaternion, Vector3} from 'three/webgpu'

/** how far in front of the work’s image the eye rises to before it glides out to where it floats, and glides to before it dives back in, in its radii */
const risen = 1.4
/** how far behind the work’s image the eye hides before it rises and once it dove back in, in its radii: all of it */
const sunk = 1.15
/** how far inside the image’s edges the eye breaks its surface at least, in its radii, so the frame stays clear of its rings */
const margin = 1.6
/** how far out into the room the eye arcs as it glides out to where it floats, in its radii */
const arc = 0.4
/** looking straight out of the work, iris first, as the eye rises */
const outward = new Quaternion
const inward = new Quaternion
const rest = {
  position: new Vector3,
  quaternion: new Quaternion,
}
const surface = new Vector3
const toward = new Vector3
const facing = new Matrix4
const up = new Vector3(0, 1, 0)
/** How far `t` has come from `from` to `to`: 0 before, 1 after. */
const span = (t: number, from: number, to: number) => clamp((t - from) / (to - from), 0, 1)
/** Eases in and out, slow at either end. */
const smooth = (t: number) => t * t * (3 - 2 * t)
/** Eases in and out more gently still, at rest at either end in speed and in acceleration. */
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
/** Fastest at first, braking into its end. */
const easeOut = (t: number, power: number) => 1 - (1 - t) ** power
/** Slow off the mark, fastest at its end. */
const easeIn = (t: number, power: number) => t ** power

/** Where an eye at `from`, `ball` meters in radius, breaks the surface of the work’s image: on the image right behind it, or as near as its margin leaves room for, in the work’s space, into `into`. */
export function surfaceBehind({height, imageDepth, width}: GazedWork, from: Vector3Like, ball: number, into = new Vector3) {
  const across = Math.max(0, width / 2 - margin * ball)
  const high = Math.max(0, height / 2 - margin * ball)
  return into.set(clamp(from.x, -across, across), clamp(from.y, -high, high), imageDepth)
}

/**
 * Moves the curator’s `eye`, `ball` meters in radius, as it is at home in the art: as it pops in, `appeared` 0–1 through it, it rises out of the work’s image right behind where it floats, iris first, `ripple` running rings out across the image as if it were water, and glides out to where it floats, arcing out into the room a little and turning to where it looks; as it vanishes, `vanished` 0–1 through it, it turns its back on whoever watches, glides back to the image and dives in, rings closing over it. Wholly behind the image, it shows nothing.
 * The eye floats and looks as the gaze has it at rest before, which it leaves as it is in between, as the ripple shows nothing.
 */
export default function surfacing(eye: Object3D, ripple: GazeRipple, work: GazedWork, ball: number, appeared: number, vanished: number) {
  if (appeared >= 1 && !(vanished > 0)) {
    ripple.hide()
    return
  }
  rest.position.copy(eye.position)
  rest.quaternion.copy(eye.quaternion)
  const at = surfaceBehind(work, rest.position, ball, surface)
  if (appeared < 1) {
    const t = appeared
    const rising = easeOut(span(t, 0.06, 0.42), 2.2)
    const gliding = smoother(span(t, 0.42, 1))
    eye.position.set(at.x, at.y, lerp(at.z - sunk * ball, at.z + risen * ball, rising)).lerp(rest.position, gliding)
    eye.position.z += Math.sin(Math.PI * gliding) * arc * ball
    eye.quaternion.slerpQuaternions(outward, rest.quaternion, smooth(span(t, 0.35, 0.9)))
    // Wholly behind the image until it rises.
    if (t < 0.06) {
      eye.scale.setScalar(0)
    }
    ripple.show(at, ball, {
      outer: [easeOut(span(t, 0.02, 0.6), 2), t > 0.02 ? 1 : 0],
      inner: [easeOut(span(t, 0.22, 0.85), 2), t > 0.22 ? 0.7 : 0],
      flash: span(t, 0, 0.08) * (1 - smooth(span(t, 0.1, 0.45))),
    })
    return
  }
  const t = Math.min(vanished, 1)
  const gliding = smoother(span(t, 0.05, 0.55))
  const plunging = easeIn(span(t, 0.55, 0.8), 2)
  eye.position.copy(rest.position).lerp(toward.set(at.x, at.y, at.z + risen * ball), gliding)
  eye.position.z = lerp(eye.position.z, at.z - sunk * ball, plunging)
  // It turns to the work, its back to whoever watches, its torn nerve trailing.
  inward.setFromRotationMatrix(facing.lookAt(toward.copy(eye.position).setZ(eye.position.z - 1), eye.position, up))
  eye.quaternion.slerpQuaternions(rest.quaternion, inward, smooth(span(t, 0, 0.3)))
  // Wholly behind the image once it dove in.
  if (t >= 0.8) {
    eye.scale.setScalar(0)
  }
  ripple.show(at, ball, {
    outer: [easeOut(span(t, 0.62, 1), 2), t > 0.62 ? 1 : 0],
    inner: [easeOut(span(t, 0.7, 1), 2), t > 0.7 ? 0.6 : 0],
    flash: span(t, 0.6, 0.65) * (1 - span(t, 0.65, 0.85)),
  })
}
