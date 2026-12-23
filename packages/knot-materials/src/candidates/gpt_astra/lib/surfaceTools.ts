import type {Node} from 'three/webgpu'

import {normalViewGeometry, positionViewDirection, tangentView, vec2, vec3, wgsl} from 'three/tsl'

import {knotCircumference, knotLength} from './tubeMetric.ts'

/** Physical extents of one UV repeat in the arc-length frame, for native WGSL kernels. */
export const tubeExtent = `vec2f(${knotLength},${knotCircumference})`

/** A single WGSL call returns three RGB-sized outputs. Project the matrix onto the basis vectors to access its columns without untyped TSL indexing. */
export function surfaceLayers(result: Node) {
  const layers = (result as Node<'mat3'>).toVar()
  return {
    pigment: layers.mul(vec3(1, 0, 0)),
    finish: layers.mul(vec3(0, 1, 0)),
    accents: layers.mul(vec3(0, 0, 1)),
  }
}

/** View projection before the material perturbs the shading normal. The knot has positive UV handedness. */
export function surfaceView() {
  const t = tangentView.normalize()
  const b = normalViewGeometry.cross(t).normalize()
  return vec2(t.dot(positionViewDirection), b.dot(positionViewDirection))
}

/** Value noise for painted surfaces. For fields continuous across the tube wrap, pass an integer lattice period. */
export const brushTools = wgsl(`
fn seed2(p: vec2f) -> f32 {
  var q = fract(vec3f(p.xyx) * vec3f(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

fn wash(p: vec2f, period: vec2f) -> f32 {
  let i = floor(p);
  let a = i - period * floor(i / period);
  let b = (a + 1.) % period;
  let f = smoothstep(vec2f(0), vec2f(1), fract(p));
  return mix(mix(seed2(a), seed2(vec2f(b.x,a.y)), f.x), mix(seed2(vec2f(a.x,b.y)), seed2(b), f.x), f.y);
}

fn grain(p: vec2f) -> f32 {
  return wash(p, vec2f(1024));
}

fn line(d: f32, radius: f32, pixel: f32) -> f32 {
  let w = max(radius, pixel);
  return (1. - smoothstep(w - pixel, w + pixel, abs(d))) * radius / w;
}

fn fill(d: f32, pixel: f32) -> f32 {
  return 1. - smoothstep(-pixel, pixel, d);
}
`)
