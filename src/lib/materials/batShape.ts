import type {Node} from 'three/webgpu'

import {float, mix, rotate, sin, vec2} from 'three/tsl'

/**
 * The inside of a bat seen from the front with its wings spread, positive within it, in its own units, which run from −1 to 1 across its wingspan: a round head with pointed ears on a slim body, and two wings, each stretched from a shoulder over an arched arm to a pointed tip and scalloped between its fingers. `flap` beats them, from −1 with the tips down to 1 with them up.
 */
export default function batShape(point: Node<'vec2'>, flap: Node<'float'>) {
  const {x, y} = point
  // how far out along the wing, from the shoulder to the tip
  const out = x.abs().sub(0.07).div(0.88)
  const along = out.clamp(0, 1)
  const tip = flap.mul(0.5).add(0.06)
  const arch = sin(along.mul(Math.PI)).mul(flap.mul(0.07).add(0.11))
  const top = mix(float(0.1), tip, along.pow(0.9)).add(arch)
  const depth = float(1).sub(along).pow(0.75).mul(0.36).add(0.03)
  const scallops = sin(along.mul(Math.PI * 3.2)).abs().pow(0.6).mul(depth).mul(0.45)
  const bottom = top.sub(depth).add(scallops)
  const wing = top.sub(y).min(y.sub(bottom)).min(float(1).sub(out).mul(0.88)).min(out.add(0.08))
  const body = ellipse(point, [0, -0.02], [0.085, 0.2])
  const head = float(0.075).sub(point.sub(vec2(0, 0.2)).length())
  const mirrored = vec2(x.abs(), y)
  const ears = ellipse(mirrored, [0.05, 0.29], [0.024, 0.065], -0.35)
  return {
    body: wing.max(body).max(head).max(ears),
    eyes: float(0.014).sub(mirrored.sub(vec2(0.028, 0.205)).length()),
  }
}
/** the inside of an ellipse, positive within it, about in units of its smaller radius, optionally tilted by `angle` radians */
function ellipse(point: Node<'vec2'>, center: readonly [number, number], radii: readonly [number, number], angle = 0) {
  const local = rotate(point.sub(vec2(...center)), float(-angle))
  return float(1).sub(local.div(vec2(...radii)).length()).mul(Math.min(...radii))
}
