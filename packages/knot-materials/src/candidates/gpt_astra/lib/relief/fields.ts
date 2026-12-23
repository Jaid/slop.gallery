import {wgsl} from 'three/tsl'

/** Curves and distance fields in pattern space. Pass the pixel width of the *unfolded* coordinates through repeats. */
export const fields = wgsl(/* wgsl */`
const tau = 6.28318530718;
const pi = 3.14159265359;

fn sq(x: f32) -> f32 { return x * x; }
fn bell(x: f32) -> f32 { return exp(-x*x); }
fn pulse(a: f32) -> f32 { return 0.5 + 0.5*cos(a); }
fn turn(p: vec2f, a: f32) -> vec2f { return cos(a)*p + sin(a)*vec2f(-p.y,p.x); }
fn wrap(p: vec2f, period: vec2f) -> vec2f { return p - period*floor(p/period); }
fn fill(d: f32, pixel: f32) -> f32 {
  let w = max(0.00001, 0.6*pixel);
  return 1.0 - smoothstep(-w,w,d);
}
fn line(d: f32, width: f32, pixel: f32) -> f32 {
  let w = max(0.00001, 0.6*pixel);
  return fill(abs(d)-max(w,width),pixel)*min(1.0,width/w);
}
fn box(p: vec2f, halfSide: vec2f) -> f32 {
  let d = abs(p) - halfSide;
  return length(max(d,vec2f(0))) + min(0.0,max(d.x,d.y));
}
fn segment(p: vec2f, a: vec2f, b: vec2f) -> f32 {
  let u = b-a;
  return length(p-a-u*saturate(dot(p-a,u)/max(1e-8,dot(u,u))));
}

// A small integer avalanche, also stable for lattice points with negative indices.
fn dice(p: vec3f) -> f32 {
  let q = bitcast<vec3u>(vec3i(p));
  var h = q.x*1597334677u + q.y*3812015801u + q.z*2798796415u + 4351u;
  h = (h ^ (h >> 16u))*0x7feb352du;
  h = (h ^ (h >> 15u))*0x846ca68bu;
  return f32(h ^ (h >> 16u)) * (1.0 / 4294967296.0);
}
fn hash2(p: vec2f) -> f32 { return dice(vec3f(p,0)); }
fn lattice(p: vec2f, f: vec2f, z: f32) -> f32 {
  let a = vec3f(p,z);
  return mix(mix(dice(a),dice(a+vec3f(1,0,0)),f.x),
             mix(dice(a+vec3f(0,1,0)),dice(a+vec3f(1,1,0)),f.x),f.y);
}
fn grain(p: vec2f) -> f32 {
  let f = fract(p);
  return lattice(floor(p),f*f*(3.0-2.0*f),0.0);
}
fn cloud(p: vec3f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let a = f*f*(3.0-2.0*f);
  return mix(lattice(i.xy,a.xy,i.z),lattice(i.xy,a.xy,i.z+1.0),a.z);
}

// Fourier integral of the knot centerline speed and frame spin. The integer
// winding is retained so both UV joins still close exactly after straightening.
fn loom(uv: vec2f) -> vec2f {
  let a = uv.x * (3.0*tau);
  return uv + vec2f(0.016326*sin(a)+0.000412*sin(2.0*a),
                    0.04142*sin(a)-0.00948*sin(3.0*a)+0.00697*sin(4.0*a)-0.00305*sin(5.0*a));
}

// One value across the WGSL / TSL boundary. The last column is available
// for custom optical or geometric channels, e.g. a cutout or a lens normal.
fn finish(dye: vec3f, metal: f32, glow: vec3f, rough: f32, height: f32, coat: f32, polish: f32) -> mat4x4f {
  return mat4x4f(vec4f(dye,metal), vec4f(glow,rough), vec4f(height,coat,polish,0), vec4f(0));
}
`)
