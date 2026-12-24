import type {Node} from 'three/webgpu'

import {cameraViewMatrix, cameraWorldMatrix, float, Fn, If, Loop, mix, rotate, smoothstep, vec2, vec4} from 'three/tsl'

import {warpSource} from '../../rendering/screenWarp.ts'

type Light = Node<'vec3'>

const face = (point: Node<'vec2'>) => cameraWorldMatrix.mul(vec4(point, 0, 0)).xyz
/**
 * Where the camera sees the point through a room bent by `warp`, its twist, pull and reach: warpSource inverted. A trail’s mark of the whirl takes the bend from when it was laid down. Otherwise the room’s own moving lens still reels the entire wake in at release, even with perfectly stationary world-space geometry.
 * The lens only changes the projected position. Retain the depth of the mark; reproject for whatever camera draws it, including a mirror or a viewer moving around the paused scene.
 */
export function asLaid(point: Light, center: Light, warp: Light) {
  const view = cameraViewMatrix.mul(vec4(point, 1))
  const portal = cameraViewMatrix.mul(vec4(center, 1))
  const scale = view.z.negate().max(0.001).div(portal.z.negate().max(0.001))
  const from = view.xy.sub(portal.xy.mul(scale))
  const radius = from.length().div(scale.mul(warp.z.max(0.001))).min(1)
  // r · (1 + pull · (1 − r)²) = radius. Two Newton steps suffice until the landing beat (pull ≤ 0.6).
  let r = radius
  for (let i = 0; i < 2; i++) {
    const grip = warp.y.mul(r.oneMinus())
    const error = r.mul(grip.mul(r.oneMinus()).add(1)).sub(radius)
    r = r.sub(error.div(grip.mul(r.mul(3).oneMinus()).add(1)))
  }
  const amount = r.oneMinus().pow2()
  const seen = rotate(from, amount.mul(warp.x).negate()) as unknown as Node<'vec2'>
  const shift = seen.div(amount.mul(warp.y).add(1)).sub(from)
  return point.add(face(shift.mul(smoothstep(0.01, 0.08, view.z.max(portal.z).negate()))))
}

/** how often {@link alongWith} halves the distance it looks for a point in: down to 2 cm at the warp’s widest, which it then reads between */
const halvings = 8

/**
 * Where the camera sees the point through the room as it is bent now, by `warp`, its twist, pull and reach, and `ripple`, where its crest runs and how far it shifts the view: warpSource inverted, whatever its bend, like the recoil and the shockwave of the landing. What a solid work holds on to or leaves behind in its flight needs it, as the scene draws the work before the room bends.
 */
export function alongWith(point: Light, center: Light, warp: Light, ripple: Node<'vec2'>) {
  const view = cameraViewMatrix.mul(vec4(point, 1))
  const portal = cameraViewMatrix.mul(vec4(center, 1))
  const scale = view.z.negate().max(0.001).div(portal.z.negate().max(0.001))
  const from = view.xy.sub(portal.xy.mul(scale))
  const shift = Fn(() => {
    const radius = from.length().div(scale.mul(warp.z.max(0.001))).toVar()
    const source = (r: Node<'float'>) => warpSource(vec2(r, 0), {
      front: ripple.x,
      pull: warp.y,
      ripple: ripple.y,
      twist: float(0),
    }).x
    const low = float(0).toVar()
    const high = float(1).toVar()
    Loop(halvings, () => {
      const middle = low.add(high).div(2).toVar()
      If(source(middle).lessThan(radius), () => {
        low.assign(middle)
      }).Else(() => {
        high.assign(middle)
      })
    })
    const [near, far] = [source(low).toVar(), source(high).toVar()]
    const seen = mix(low, high, radius.sub(near).div(far.sub(near).max(1e-6)).saturate())
    const turned = rotate(from, seen.oneMinus().pow2().mul(warp.x).negate()) as unknown as Node<'vec2'>
    return turned.mul(seen.div(radius.max(1e-5))).sub(from).mul(radius.lessThan(1).toFloat())
  })()
  return point.add(face(shift.mul(smoothstep(0.01, 0.08, view.z.max(portal.z).negate()))))
}
