import type {Node} from 'three/webgpu'

import {dot, exp, Fn, mat3, mix, pow, smoothstep, step, vec3} from 'three/tsl'

// Ported from Polyphony Digital’s reference implementation 1.0 in its SDR mode with ICtCp.
// https://blog.selfshadow.com/publications/s2025-shading-course/pdi/supplemental/gt7_tone_mapping.cpp
// MIT License, Copyright (c) 2025 Polyphony Digital Inc.

/** SDR paper white, 250 cd/m², in units of 100 cd/m² */
const peak = 2.5
const alpha = 0.25
const grayPoint = 0.538
const linearSection = 0.444
const toeStrength = 1.28
const slope = (linearSection - 1) / (alpha - 1)
const shoulder = {
  a: peak * linearSection + peak * slope,
  b: -peak * slope * Math.exp(linearSection / slope),
  c: -1 / (slope * peak),
}
const blendRatio = 0.6
const fade = [0.98, 1.16] as const
const pq = {
  c1: 0.8359375,
  c2: 18.8515625,
  c3: 18.6875,
  m1: 0.1593017578125,
  m2: 78.84375,
}
/** PQ of a gray at the peak, the intensity the chroma fades by */
const peakIntensity = (() => {
  const y = (peak / 100) ** pq.m1
  return ((pq.c1 + pq.c2 * y) / (1 + pq.c3 * y)) ** pq.m2
})()
const rows = (color: Node<'vec3'>, ...[x, y, z]: [x: Row, y: Row, z: Row]) => vec3(dot(color, vec3(...x)), dot(color, vec3(...y)), dot(color, vec3(...z)))
type Row = [number, number, number]
const srgbToRec2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.088), vec3(0.0433, 0.0113, 0.8956))
const rec2020ToSrgb = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187))
const encodePq = (light: Node<'vec3'>) => {
  const y = light.div(100).max(1e-9).pow(pq.m1).toVar()
  return y.mul(pq.c2).add(pq.c1).div(y.mul(pq.c3).add(1)).pow(pq.m2)
}
const decodePq = (signal: Node<'vec3'>) => {
  const n = signal.clamp(0, 1).pow(1 / pq.m2).toVar()
  return n.sub(pq.c1).max(0).div(vec3(pq.c2).sub(n.mul(pq.c3))).pow(1 / pq.m1).mul(100)
}
const toIctcp = (color: Node<'vec3'>) => {
  const lms = encodePq(rows(color, [1688 / 4096, 2146 / 4096, 262 / 4096], [683 / 4096, 2951 / 4096, 462 / 4096], [99 / 4096, 309 / 4096, 3688 / 4096])).toVar()
  return rows(lms, [0.5, 0.5, 0], [6610 / 4096, -13_613 / 4096, 7003 / 4096], [17_933 / 4096, -17_390 / 4096, -543 / 4096])
}
const fromIctcp = (ictcp: Node<'vec3'>) => {
  const lms = decodePq(rows(ictcp, [1, 0.00860904, 0.11103], [1, -0.00860904, -0.11103], [1, 0.560031, -0.320627])).toVar()
  return rows(lms, [3.43661, -2.50645, 0.0698454], [-0.79133, 1.9836, -0.192271], [-0.0259499, -0.0989137, 1.12486]).max(0)
}
/** a toe, a linear section and a shoulder that converges to the peak, per channel */
const curve = (x: Node<'vec3'>) => {
  const toe = pow(x.div(grayPoint), vec3(toeStrength)).mul(grayPoint)
  const body = mix(toe, x, smoothstep(vec3(0), vec3(grayPoint), x))
  return mix(body, exp(x.mul(shoulder.c)).mul(shoulder.b).add(shoulder.a), step(vec3(linearSection * peak), x))
}
/**
 * The tone mapping of Gran Turismo 7 for SDR screens: a curve per channel, 60% of which takes the chroma of the original color back, fading to white past the screen’s peak.
 * It maps linear sRGB, multiplied by the exposure, to linear sRGB from 0 to 1. Colors up to about 0.4 pass nearly as they are and a 1 shows at 0.84, which leaves the rest to highlights up to about 1.5.
 */
const gt7ToneMapping = Fn(([color, exposure]: [Node<'vec3'>, Node<'float'>]) => {
  const wide = srgbToRec2020.mul(color.mul(exposure).mul(peak)).max(1e-9).toVar()
  const original = toIctcp(wide).toVar()
  const skewed = curve(wide).toVar()
  const chroma = smoothstep(fade[0], fade[1], original.x.div(peakIntensity)).oneMinus()
  const scaled = fromIctcp(vec3(toIctcp(skewed).x, original.yz.mul(chroma)))
  return rec2020ToSrgb.mul(mix(skewed, scaled, blendRatio).min(peak).div(peak)).clamp(0, 1)
})
export default gt7ToneMapping
