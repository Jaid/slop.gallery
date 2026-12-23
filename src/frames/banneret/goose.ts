import type {Node} from 'three/webgpu'

import {vec2} from 'three/tsl'

type Float = Node<'float'>

/** The signed distance to a goose, walking to the left with its head up and a crown on it, about two units tall. */
export default function goose(p: Node<'vec2'>): Float {
  const oval = (x: number, y: number, a: number, b: number, turned = 0) => {
    const [c, s] = [Math.cos(turned), Math.sin(turned)]
    const q = p.sub(vec2(x, y))
    return vec2(q.x.mul(c).add(q.y.mul(s)).div(a), q.y.mul(c).sub(q.x.mul(s)).div(b)).length().sub(1).mul(Math.min(a, b))
  }
  const limb = (ax: number, ay: number, bx: number, by: number, half: number) => {
    const [dx, dy] = [bx - ax, by - ay]
    const q = p.sub(vec2(ax, ay))
    const t = q.x.mul(dx).add(q.y.mul(dy)).div(dx * dx + dy * dy).clamp()
    return q.sub(vec2(dx, dy).mul(t)).length().sub(half)
  }
  const trunk = oval(0.12, -0.18, 0.52, 0.32, 0.3)
  const tail = oval(0.62, 0.08, 0.24, 0.09, 0.75)
  const neck = limb(-0.22, -0.05, -0.34, 0.3, 0.13).min(limb(-0.34, 0.3, -0.28, 0.58, 0.1))
  const head = oval(-0.32, 0.64, 0.17, 0.125, -0.12)
  const bill = oval(-0.53, 0.6, 0.13, 0.05, 0.12)
  const legs = limb(0.04, -0.42, -0.02, -0.76, 0.035).min(limb(-0.02, -0.78, -0.2, -0.8, 0.034)).min(limb(0.26, -0.4, 0.34, -0.74, 0.035)).min(limb(0.34, -0.78, 0.16, -0.8, 0.034))
  const wing = oval(0.24, -0.1, 0.34, 0.15, 0.34).abs().sub(0.022)
  const eye = p.sub(vec2(-0.36, 0.675)).length().sub(0.026)
  const crownAt = p.sub(vec2(-0.29, 0.83))
  const points = crownAt.x.add(0.17).div(0.0852).fract().sub(0.5).abs().mul(0.17)
  const crown = crownAt.x.abs().sub(0.165).max(crownAt.y.abs().sub(0.045).max(crownAt.y.negate().sub(0.045))).min(crownAt.x.abs().sub(0.17).max(crownAt.y.sub(points.oneMinus().mul(0.13)).max(crownAt.y.negate())))
  return trunk.min(tail).min(neck).min(head).min(bill).min(legs).max(wing.negate()).max(eye.negate()).min(crown)
}
