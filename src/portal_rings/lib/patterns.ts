import type {Size} from './ringNodes.ts'
import type {Node} from 'three/webgpu'

import {atan, cos, exp, float, floor, hash, mix, mod, mx_fractal_noise_float, mx_noise_float, mx_noise_vec3, sin, smoothstep, vec2, vec3} from 'three/tsl'

import {bell, circle, turn} from './ringNodes.ts'

export type F = Node<'float'>
export type V2 = Node<'vec2'>
export type V3 = Node<'vec3'>
export const noise = (at: V2 | V3): F => mx_noise_float(at)
export const fbm = (at: V2 | V3, octaves = 3): F => mx_fractal_noise_float(at, octaves)
/** From −1…1 to 0…1. */
export const unit = (value: F) => value.mul(0.5).add(0.5).clamp(0, 1)
/** Thin bright lines where the noise passes through nothing. */
export const ridge = (value: F, sharp: Size = 6) => value.abs().oneMinus().max(0).pow(sharp)
/** A point for noise that closes round the ring. */
export const around = (angle: F, scale: Size, height: Size) => vec3(circle(angle, scale), height)
/** From 0 to 1 as the value passes nothing, within `soft` of it. */
const passing = (value: F, soft: Size) => {
  const share = value.div(soft).mul(0.5).add(0.5).clamp(0, 1)
  return share.mul(share).mul(share.mul(-2).add(3))
}
/** 1 between the two, soft at both ends. */
export const between = (value: F, from: Size, to: Size, soft: Size = 0.02) => passing(value.sub(from), soft).mul(passing(value.sub(to).negate(), soft))
/** The point stirred by eddies about `1 / scale` wide. */
export const stirred = (at: V3, amount: Size, scale = 1): V3 => at.add(mx_noise_vec3(at.mul(scale)).mul(amount))
/** What is left of something that vanishes piece by piece, and the edge along which it does. `holds` from 0 to 1 tells which pieces hold on the longest. */
export const eaten = (wane: F, holds: F, edge = 0.05) => {
  const gone = wane.mul(1 + edge * 2).sub(edge * 1.5)
  return {
    left: smoothstep(gone, gone.add(edge), holds),
    burning: bell(holds.sub(gone).sub(edge * 0.5), edge * 0.6).mul(smoothstep(0, 0.03, wane)).mul(smoothstep(1, 0.93, wane)),
  }
}
/** The color leaning toward violet, its companion in every fusion, fully at 1. */
export const shifted = (color: V3, amount: Size): V3 => mix(color, vec3(0.36, 0.2, 1.1), amount)
/** Turns the point of a plane. */
export const spun = (point: V2, by: F): V2 => vec2(point.x.mul(cos(by)).sub(point.y.mul(sin(by))), point.x.mul(sin(by)).add(point.y.mul(cos(by))))
/** A flash now and then, sharper with a higher power. */
export const twinkle = (time: F, phase: F, rate: Size, power: Size = 5) => sin(time.mul(rate).add(phase.mul(turn * 13))).mul(0.5).add(0.5).pow(power)
/** A swarm laid out in groups of so many: which one the grain is in, its place there and the group’s own fixed numbers. */
export const clustered = (index: Node<'uint'>, each: number) => {
  const group = floor(float(index).div(each))
  return {
    group,
    own: (salt: number) => hash(group.add(salt * 1009 + 5)),
    place: float(index).sub(group.mul(each)),
  }
}
export type V4 = Node<'vec4'>
/** The color of the spectrum from red at 0 to violet at 1, black beyond. */
export const spectral = (at: F): V3 => {
  const lobe = (middle: number, wide: number) => bell(at.sub(middle), wide)
  return vec3(lobe(0.16, 0.2).add(lobe(0.98, 0.12).mul(0.42)), lobe(0.44, 0.19), lobe(0.76, 0.17)).mul(smoothstep(-0.12, 0.04, at)).mul(smoothstep(1.16, 0.98, at))
}
/** A hoop of light that whirls about an axle in the picture’s plane, as the eye sees it: its line and the fan it leaves behind on the ball it sweeps, on the half of it toward the viewer and on the other. `tumbled` is how far it has turned, `fade` how fast the fan dies away behind it and `eased` over how much of it it comes up, both in radians. */
export const whirled = (p: V2, {axle, eased = 1e-3, fade, hand, size, tumbled, width}: {
  axle: F
  eased?: Size
  fade: F
  hand: number
  size: F
  tumbled: F
  width: number
}) => {
  const heading = vec2(cos(axle), sin(axle))
  const beside = p.dot(vec2(heading.y.negate(), heading.x))
  const square = size.mul(size).sub(p.dot(p))
  const depth = square.max(0).sqrt()
  const away = beside.mul(beside).add(square.max(0)).max(1e-5).sqrt()
  const inside = smoothstep(0, 0.012, square)
  // Where one looks along the ball’s skin, there is more of it.
  const skin = depth.div(size).oneMinus().pow(2.2).mul(0.8).add(0.2)
  const half = (side: number) => {
    const lag = mod(tumbled.sub(atan(depth.mul(side), beside)).mul(hand).add(Math.PI * 200), Math.PI)
    const off = lag.min(lag.sub(Math.PI).abs()).mul(away)
    return {
      fan: exp(lag.negate().div(fade)).mul(smoothstep(0, eased, lag)).mul(smoothstep(Math.PI, float(Math.PI).sub(eased), lag)).mul(skin).mul(inside),
      line: bell(off, width).mul(inside),
    }
  }
  return {
    far: half(-1),
    near: half(1),
  }
}
