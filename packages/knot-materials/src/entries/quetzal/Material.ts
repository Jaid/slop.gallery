import type {Node, Texture} from 'three/webgpu'

import {normalLocal, positionGeometry, positionView, time, uv, wgsl, wgslFn} from 'three/tsl'

import {fields} from '../../candidates/gpt_astra/lib/relief/fields.ts'
import {ReliefMaterial, tubeEye} from '../../candidates/gpt_astra/lib/relief/ReliefMaterial.ts'
import {displacementView} from '../../lib/displacementView.ts'
import knotData from './data.ts'

// Staggered rows of overlapping vanes. At the two side cusps, the previous
// and next tips meet exactly. Keep the unwrapped feather ID for the flutter.
const vanes = wgsl(/* wgsl */`
fn plumes(uv: vec2f, t: f32) -> vec2f {
  let st = loom(uv);
  let breeze = 0.095*sin(tau*(5.0*st.x + st.y)-t*1.6) + 0.045*sin(tau*(11.0*st.x-2.0*st.y)+t);
  return vec2f(32.0*st.x, 6.0*st.y + 3.0*st.x + breeze);
}
fn feather(q: vec2f) -> vec4f {
  var i = floor(q.x);
  let side = 2.0*fract(q.y - 0.5*i)-1.0;
  i += step(1.0-pow(abs(side),1.65),fract(q.x));
  let row = q.y - 0.5*i;
  return vec4f(q.x-i, 2.0*fract(row)-1.0, i, floor(row));
}
fn flute(f: vec2f, lift: f32) -> f32 {
  let rib = sq(1.0-f.y*f.y);
  let tip = 1.0-f.x-pow(abs(f.y),1.65);
  return (0.0035 + lift*0.008)*rib*smoothstep(-0.88,0.87,f.x)*smoothstep(0.0,0.19,tip);
}
fn ruffle(q: vec2f, eyeRange: f32, t: f32) -> f32 {
  let ripple = pulse(q.x*(tau/8.0) + q.y*(tau/3.0) - t*2.7);
  return ripple*(1.0-0.75*smoothstep(1.1,3.8,eyeRange));
}
`, [fields])
const raise = wgslFn(/* wgsl */`
fn raise(st: vec2f, dist: f32, t: f32) -> f32 {
  let q = plumes(st,t);
  return flute(feather(q).xy, ruffle(q,dist,t));
}`, [vanes])
const plumage = wgslFn(/* wgsl */`
fn plumage(st: vec2f, eye: vec3f, dist: f32, t: f32) -> mat4x4f {
  let q = plumes(st,t);
  let fw = fwidth(q);
  let px = max(fw.x,1.8*fw.y);
  let f = feather(q);
  let id = wrap(vec2f(f.z,f.w+floor(f.z*0.40625)), vec2f(32,6));
  let seed = hash2(id);
  let lift = ruffle(q,dist,t);
  let y = abs(f.y);
  let tip = 1.0-f.x-pow(y,1.65);
  let root = f.x+pow(1.0-y,1.65);
  let border = min(tip,root);
  let rachis = line(y,0.012+0.012*(1.0-f.x),px);

  // Each half has its own comb angle. The moving light follows the vanes,
  // not the screen, and changes wavelength as the feather rolls over.
  let a = f.x - 0.30*y - 0.48*y*y - 0.08*f.x*y;
  let tilt = eye.x*0.66 + eye.y*(0.5*f.y+0.24) + 0.22*sin(4.0*a+seed*3.0);
  let flash = bell((tilt + 0.27*f.x - 0.16 + 0.13*lift)*6.8);
  let shift = smoothstep(-0.40,0.86,tilt + 0.39*(1.0-eye.z) + seed*0.50 - 0.25 + 0.1*lift);
  let barb = (a + grain(f.xy*7.0+seed)*0.022)*27.0 + seed*9.0;
  let teeth = 1.0-smoothstep(0.22,0.8,px*27.0);
  let comb = mix(0.63, pow(pulse(barb*tau),0.38),teeth);
  let flakes = grain(vec2f(barb*2.0,y*4.0+seed));
  let split = smoothstep(0.72,0.94,flakes)*smoothstep(0.22,0.85,y)*teeth;
  let sheen = sq(saturate(0.8-y*0.7)) + flash*0.94;
  let lagoon = mix(vec3f(0.003,0.08,0.36),vec3f(0.002,0.49,0.28),smoothstep(0.08,0.64,shift));
  let green = mix(lagoon,vec3f(0.41,0.68,0.009),sq(sq(shift)));
  var pigment = green*(0.3+sheen)*(0.55+comb*0.65)*(1.0-0.7*split);
  pigment = mix(pigment,vec3f(0.025,0.06,0.055),rachis);
  var gold = line(y,0.008,px)*0.82;

  // Eccentric nested drops, with the blue heart displaced toward the tip.
  let o = vec2f((f.x-0.255)*3.25,f.y*2.10);
  let r = length(vec2f(o.x,o.y*(1.0+0.24*o.x))) + 0.023*(comb-0.6);
  let iris = length(o-vec2f(0.21,0.0));
  let eyespot = smoothstep(0.18,0.3,seed);
  let ring = (line(r-1.10,0.105,px*4.0)+line(r-1.34,0.025,px*4.0))*eyespot;
  let blue = mix(vec3f(0.005,0.068,0.82),vec3f(0.14,0.006,0.54),shift);
  var spot = mix(blue,vec3f(0.005,0.81,0.98),smoothstep(0.48,0.85,r));
  spot = mix(spot,vec3f(0.003,0.002,0.027),fill(iris-0.495,px*3.6));
  spot *= (0.72+flash*0.85)*(0.5+comb*0.7);
  let eyeMask = fill(r-1.05,px*4.0)*eyespot;
  pigment = mix(pigment,spot,eyeMask);
  gold = saturate(gold*(1.0-eyeMask) + ring + line(tip-0.073,0.016,px*1.9));
  pigment = mix(pigment,vec3f(0.95,0.51,0.085)*(0.7+flash*0.85),gold);
  let shade = (0.045+0.955*smoothstep(0.01,0.4,root))*smoothstep(-0.009,0.06,border);
  let glitter = pow(flakes,13.0)*teeth*flash*4.0;
  let glint = (mix(green,spot,eyeMask)+vec3f(0.025,0.06,0.035))*(flash*(0.08+comb*0.16)+glitter);
  let height = flute(f.xy,lift) + 0.0014*sq(1.0-y) + 0.00055*gold + 0.00016*comb + 0.0012*smoothstep(0.0,0.07,border);
  return finish(pigment*shade,0.62+gold*0.32, (pigment*0.12 + glint)*shade,
                0.4-0.12*comb-0.11*gold,height,0.18*shade,0.19);
}`, [vanes])

export default class extends ReliefMaterial {
  constructor(environment: Texture) {
    super(environment, 1.1)
    this.name = knotData.id
    this.segments = {
      along: 256,
      around: 64,
    }
    const lift = raise(uv(), displacementView().distance, time) as Node<'float'>
    this.positionNode = positionGeometry.add(normalLocal.mul(lift))
    this.applyFinish(plumage(uv(), tubeEye(), positionView.length(), time))
    this.anisotropy = 0.6
    this.anisotropyRotation = 0.38
  }
}
