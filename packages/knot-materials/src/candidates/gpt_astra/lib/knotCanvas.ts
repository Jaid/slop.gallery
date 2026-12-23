import type {Node} from 'three/webgpu'

import {normalLocal, positionGeometry, tangentLocal, time, uv, vec2, vec3, wgsl, wgslFn} from 'three/tsl'

import {displacementView} from '../../../lib/displacementView.ts'
import {TAU} from '../../../lib/TAU.ts'
import {viewerFrame} from '../../../lib/viewerFrame.ts'

/** SDF coverage and band limiting use the unwrapped footprint, not derivatives through cell boundaries. */
export const brushes = wgsl(/* wgsl */ `
const tau = 6.28318530718;
fn sq(x: f32) -> f32 { return x*x; }
fn turn(p: vec2f, a: f32) -> vec2f {
  return cos(a)*p + sin(a)*vec2f(-p.y,p.x);
}
fn wrap(p: vec2f, period: vec2f) -> vec2f { return p - period*floor(p/period); }
fn fill(d: f32, aa: f32) -> f32 { return 1.0-smoothstep(-aa,aa,d); }
fn stroke(d: f32, w: f32, aa: f32) -> f32 {
  return fill(abs(d)-max(w,0.5*aa),aa) * min(1.0,2.0*w/aa);
}
fn footprint(p: vec2f) -> f32 { return max(0.00001,0.58*length(fwidth(p))); }
fn resolve(periodsPerPixel: f32) -> f32 { return 1.0-smoothstep(0.18,0.64,periodsPerPixel); }
fn box(p: vec2f, radius: vec2f) -> f32 {
  let d = abs(p)-radius;
  return length(max(d,vec2f(0)))+min(0.0,max(d.x,d.y));
}
fn segment(p: vec2f, a: vec2f, b: vec2f) -> f32 {
  let ab = b-a;
  return length(p-a-ab*saturate(dot(p-a,ab)/max(1e-8,dot(ab,ab))));
}
fn polar(p: vec2f) -> f32 { return atan2(p.y,p.x+1e-7)/tau; }
fn rand3(cell: vec2f) -> vec3f {
  let ij = bitcast<vec2u>(vec2i(cell));
  var x = (ij.x*1597334677u + ij.y*3812015801u) + vec3u(11,319,17389);
  x = (x^(x>>vec3u(16)))*vec3u(2246822519u);
  x = (x^(x>>vec3u(13)))*vec3u(3266489917u);
  return vec3f(x^(x>>vec3u(16)))*2.3283064e-10;
}
fn noise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let s = f*f*(3.0-2.0*f);
  return mix(mix(rand3(i).x,rand3(i+vec2f(1,0)).x,s.x),
             mix(rand3(i+vec2f(0,1)).x,rand3(i+1.0).x,s.x),s.y);
}
fn cloud(p: vec2f) -> f32 {
  let m = mat2x2f(1.7,1.3,-1.3,1.7);
  let q = m*p;
  let r = m*q;
  return 0.53*noise(p)+0.27*noise(q)+0.135*noise(r)+0.065*noise(m*r);
}
// Snell offset parallel to the shell for one unit of depth in glass (n ≈ 1.45).
fn under(eye: vec3f) -> vec2f { return eye.xy*inverseSqrt(1.1+sq(eye.z)); }
`)

/** First two harmonics of normalized arc length on the (2, 3) centerline. The outer bends otherwise stretch a circular motif to nearly twice its size. */
export function knotChart(tube: Node<'vec2'> = uv()) {
  const phase = tube.x.mul(3 * TAU)
  return vec2(tube.x.add(phase.sin().mul(0.0163)).add(phase.mul(2).sin().mul(0.00055)), tube.y)
}

/** Displace along the original tube radius using the same clock, chart and approach envelope as the fragment pass. */
export function knotRelief(source: string) {
  const sample = wgslFn<[Node<'vec2'>, Node<'float'>, Node<'float'>]>(source)
  return () => {
    const height = sample(knotChart(), time, approach(displacementView().distance)) as Node<'float'>
    return positionGeometry.add(normalLocal.mul(height))
  }
}

/** Native fragment functions return linear RGB and one material-specific scalar. The eye is expressed in the *undisturbed* tube frame, even when the result drives the normal. */
export function knotCanvas(source: string) {
  const sample = wgslFn<[Node<'vec2'>, Node<'vec3'>, Node<'float'>, Node<'float'>, Node<'vec3'>]>(source, [brushes])
  return () => {
    const {view, distance, p} = viewerFrame()
    const n = normalLocal.normalize()
    const b = n.cross(tangentLocal).normalize()
    const eye = vec3(view.dot(b.cross(n)), view.dot(b), view.dot(n).abs().clamp())
    const result = sample(knotChart(), eye, time, approach(distance), p) as Node<'vec4'>
    return result.toVar()
  }
}

function approach(distance: Node<'float'>) {
  return distance.smoothstep(1.05, 3.75).oneMinus()
}
