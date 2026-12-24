import type {Node, Texture} from 'three/webgpu'

import {mix, normalLocal, normalViewGeometry, positionGeometry, positionView, tangentView, time, uv, wgsl, wgslFn} from 'three/tsl'

import {fields} from '../../candidates/gpt_astra/lib/relief/fields.ts'
import {ReliefMaterial, tubeEye} from '../../candidates/gpt_astra/lib/relief/ReliefMaterial.ts'
import knotData from './data.ts'

const taffy = wgsl(/* wgsl */`
fn pull(st: vec2f, t: f32) -> f32 {
  let a = tau*(4.0*st.x-st.y)-t*0.63;
  let b = tau*(7.0*st.x+st.y)+t*0.44;
  return 7.0*st.x+2.0*st.y + 0.136*sin(a) + 0.075*cos(b+sin(a)) - 0.041*t;
}
fn flutes(u: f32) -> f32 {
  return 0.013*(pow(pulse((u*5.0-0.5)*tau),0.64)-0.43);
}
`, [fields])
const ribbon = wgslFn(/* wgsl */`
fn ribbon(uv: vec2f, t: f32) -> f32 { return flutes(pull(loom(uv),t)); }
`, [taffy])
const sugar = wgslFn(/* wgsl */`
fn sugar(uv: vec2f, p: vec3f, eye: vec3f, dist: f32, t: f32) -> mat4x4f {
  let st = loom(uv);
  let px = max(0.000001,0.68*length(fwidth(st*vec2f(7.18,0.817))));
  let near = 1.0-smoothstep(0.8,3.8,dist);
  let u = pull(st,t);
  let fw = max(0.00001,fwidth(u));
  let skim = 1.0-eye.z;
  let body = syrup(u,fw,skim);
  let film = cloud(p*190.0);
  let flake = smoothstep(0.82,0.98,film)*near*(1.0-smoothstep(0.001,0.004,px));

  // Three sizes of dew, with a different roll speed for each population.
  // Pick by signed distance so a large bead can swallow a satellite.
  // Condensation swells on approach. Bound the largest cap and the roll
  // amplitude together so even the meniscus stays within its own cell.
  let dew = 0.69+0.31*near;
  let big = drop(st,vec2f(27,3),t,0.31,dew);
  let small = drop(st,vec2f(63,7),t*1.72+14.0,0.48,dew);
  let dust = drop(st,vec2f(153,17),t*2.35+6.0,0.63,dew);
  var bead = select(small,big,big.w<small.w);
  bead = select(dust,bead,bead.w<dust.w);
  let rad = bead.z;
  let d = bead.xy;
  let r = length(d);
  let w = px/rad;
  let mask = fill(r-1.0,w)*(1.0-smoothstep(0.38,1.1,w));
  let xy = d*(0.942/max(1.0,r));
  let n = vec3f(xy,sqrt(max(0.0,1.0-dot(xy,xy))));
  let reflection = reflect(-eye,n);
  let v = saturate(dot(n,eye));
  let fresnel = 0.04+0.96*pow(1.0-v,4.0);

  // Refract through the spherical cap to the plane of the pulled sugar.
  // Evaluate three slightly different paths, not a screen-space grab.
  let ray = refract(-eye,n,0.75);
  let travel = rad*max(0.0,n.z-0.33)/max(0.28,-ray.z);
  let bend = ray.xy*travel/vec2f(7.18,0.817);
  let center = pull(st+bend,t);
  let split = 0.0039*r*near;
  let magnified = vec3f(syrup(center+split,fw,skim).r,syrup(center,fw,skim).g,syrup(center-split,fw,skim).b);
  let lamp = normalize(vec3f(-0.49,0.66,0.59));
  let shadow = bell(length(d+lamp.xy*0.4)*0.91)*(1.0-smoothstep(1.0,1.54,r));
  let focus = bell((length(d-lamp.xy*0.59)-0.315)*7.0)*smoothstep(0.3,1.0,r);
  let meniscus = line(r-0.905,0.037,w);
  let caustic = (0.25+0.75*eye.z)*focus*(1.0-0.7*fresnel);
  let lens = mix(magnified*(1.0-0.81*sq(saturate(r))),vec3f(0.028,0.009,0.085),0.69*fresnel);
  let dye = mix(body*(1.0-0.78*shadow),lens,mask);

  // Long softbox reflections and two opposed pin lights stay distinct in
  // close-up even when the studio environment has no sharp light sources.
  let alignment = saturate(dot(reflection,lamp));
  let stripe = bell((reflection.x+0.39)*7.2)*smoothstep(0.1,0.63,reflection.y);
  let kick = pow(saturate(dot(reflection,normalize(vec3f(0.58,-0.75,0.3)))),58.0);
  let flash = pow(alignment,72.0)*4.0+pow(alignment,12.0)*0.51+0.78*stripe+0.73*kick;
  let light = vec3f(1,0.98,1)*flash + vec3f(0.79,0.95,1)*caustic + meniscus*vec3f(0.22,0.08,0.15);
  let sparkle = flake*pow(pulse(31.0*eye.y + p.x*380.0 + 1.4*t),6.0);
  let glow = light*mask + body*0.085 + vec3f(1,0.74,0.41)*sparkle;
  let height = flutes(u)+0.000045*film;
  var surface = finish(dye,0.063,glow,0.23-0.16*mask,height,0.92,0.119-0.031*mask+0.13*smoothstep(0.08,0.4,w)*mask);
  surface[3] = vec4f(n,mask);
  return surface;
}

fn drop(st: vec2f, cells: vec2f, t: f32, threshold: f32, dew: f32) -> vec4f {
  let q = st*cells+vec2f(0.072*t,-0.09*t);
  let id = wrap(floor(q),cells);
  let h = hash2(id);
  let k = hash2(id+24.0);
  let roll = vec2f(sin(t+14.0*k),cos(t*0.82+16.0*h));
  let center = vec2f(0.30)+0.4*vec2f(fract(h*19.0),k) + 0.045*roll;
  let radius = (0.099+0.101*sq(fract(h*37.0)))*dew;
  let d = (fract(q)-center)/radius;
  let world = radius*0.817/cells.y;
  let off = 1.0-step(threshold,h);
  return vec4f(d+off*12.0,world,(length(d)-1.0)*world+off);
}

fn syrup(u: f32, w: f32, skim: f32) -> vec3f {
  let flavors = array<vec3f,5>(vec3f(1.0,0.012,0.146),vec3f(1.0,0.31,0.045),
                            vec3f(1.0,0.78,0.45),vec3f(0.009,0.68,0.78),vec3f(0.405,0.08,0.79));
  let x = fract(u)*5.0;
  let phase = fract(x);
  let flavor = flavors[min(4u,u32(x))];
  let milk = vec3f(1,0.90,0.84);
  let seam = min(phase,1.0-phase);
  let edge = line(phase-0.13,0.024,5.0*w) + line(phase-0.21,0.008,5.0*w);
  let core = pulse((phase+0.42+0.13*skim)*tau);
  let striae = 0.046*cos(phase*50.0*tau)*(1.0-smoothstep(0.0008,0.0025,w));
  let swirl = mix(flavor,milk,saturate(0.17*sq(core)+0.80*edge+striae+0.2*sq(skim)));
  return swirl*(0.23+0.77*smoothstep(0.0,0.24,seam));
}`, [taffy])

export default class extends ReliefMaterial {
  constructor(environment: Texture) {
    super(environment, 0.96)
    this.name = knotData.id
    this.segments = {
      along: 256,
      around: 64,
    }
    this.positionNode = positionGeometry.add(normalLocal.mul(ribbon(uv(), time) as Node<'float'>))
    const {normal, extra: cap} = this.applyFinish(sugar(uv(), positionGeometry, tubeEye(), positionView.length(), time))
    const n = normalViewGeometry
    const b = n.cross(tangentView).normalize()
    const lens = b.cross(n).mul(cap.x).add(b.mul(cap.y)).add(n.mul(cap.z)).normalize()
    const wet = mix(normal, lens, cap.w).normalize()
    this.normalNode = wet
    this.clearcoatNormalNode = wet
  }
}
