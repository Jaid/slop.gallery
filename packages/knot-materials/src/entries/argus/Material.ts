import type {Node, Texture} from 'three/webgpu'

import {normalLocal, positionGeometry, positionView, time, uv, wgsl, wgslFn} from 'three/tsl'

import {fields} from '../../candidates/gpt_astra/lib/relief/fields.ts'
import {ReliefMaterial, tubeEye} from '../../candidates/gpt_astra/lib/relief/ReliefMaterial.ts'
import knotData from './data.ts'

const anatomy = wgsl(/* wgsl */`
fn socket(uv: vec2f) -> vec4f {
  let q = loom(uv)*vec2f(12,2) + vec2f(0.30,0.129);
  let st = vec2f(q.x+fract(0.5*floor(q.y)),q.y);
  let id = wrap(floor(st),vec2f(12,2));
  return vec4f((fract(st)-0.5)*vec2f(1.46,1),hash2(id),id.x);
}
// Top lid descends to meet a rising lower lid. A short hold at full
// closure makes a complete blink legible, even in a fast walk-by.
fn lids(p: vec2f, seed: f32, t: f32) -> vec3f {
  let beat = t*(0.092+0.044*seed)+seed*4.4+0.32;
  let opening = smoothstep(0.015,0.208,abs(sin(beat*tau)));
  let wide = 0.91 + 0.09*pulse(t*1.72+seed*18.0);
  let curve = 1.0-sq(p.x/0.53);
  let wink = (1.0-opening)*max(0.0,curve);
  let tilt = p.x*0.044*sin(seed*10.0);
  let upper = 0.268*curve*wide - (0.268*wide+0.107)*wink;
  let lower = -0.196*curve + 0.089*wink;
  let distance = max(p.y-upper-tilt,lower+tilt-p.y);
  return vec3f(distance,opening,wink);
}
fn orb(p: vec2f, lid: vec3f) -> f32 {
  let x = sq(p.x/0.585)+sq(p.y/0.356);
  return 0.019*sq(saturate(1.0-x)) + 0.0026*bell(lid.x*16.0);
}
`, [fields])
const bulge = wgslFn(/* wgsl */`
fn bulge(uv: vec2f, t: f32) -> f32 {
  let s = socket(uv);
  return orb(s.xy,lids(s.xy,s.z,t));
}`, [anatomy])
const watch = wgslFn(/* wgsl */`
fn watch(uv: vec2f, pos: vec3f, eye: vec3f, dist: f32, t: f32) -> mat4x4f {
  let q = loom(uv)*vec2f(17.52,2);
  let px = max(0.00005,0.64*length(fwidth(q)));
  let s = socket(uv);
  let p = s.xy;
  let id = s.z;
  let near = 1.0-smoothstep(0.85,3.8,dist);
  let lid = lids(p,id,t);
  let exposed = fill(lid.x,px)*smoothstep(0.001,0.038,lid.y);
  let grainy = cloud(pos*430.0);

  // Undo the roll of the tube across the eye before aiming the iris.
  // Otherwise the iris compresses as if it were printed on a cylinder.
  let vertical = eye.y*cos(pi*p.y) + eye.z*sin(pi*p.y);
  let glance = vec2f(eye.x,vertical);
  let saccade = tanh(5.0*sin(1.47*t+18.0*id));
  let gaze = glance*vec2f(0.125,0.075) + vec2f(0.023*saccade,0.021+0.012*sin(t+id*57.0));
  let delta = p-gaze;
  let lens = delta/(0.209+0.019*id);
  let r = length(lens);
  let angle = lens/max(0.00001,r);
  let iris = fill(r-1.0,px*4.7);
  let pupil = 0.486-0.196*near+0.028*sin(2.4*t+12.0*id)+0.05*(1.0-lid.y);
  let hole = fill(r-pupil,px*4.7);

  // Independent radial fiber bundles, a copper collarette and a dark limbus.
  let curl = turn(angle,0.093*sin(r*7.0+id)+0.024*sin(15.0*angle.x+r*9.0));
  let coarse = grain(curl*13.0+id*14.0);
  let fine = grain(curl*46.0+2.7*r);
  let detail = 1.0-smoothstep(0.001,0.008,px);
  let threads = mix(coarse,0.42*coarse+0.58*fine,detail);
  let band = bell((r-pupil-0.119+coarse*0.10)*18.0);
  let edge = (1.0-smoothstep(0.74,0.97,r+0.062*(threads-0.5)));
  let pupilRim = smoothstep(pupil,pupil+0.066,r);
  let blaze = edge*pupilRim*(0.075+2.37*sq(threads))*(1.2-0.52*lens.y);
  let ruby = mix(vec3f(0.16,0.001,0.006),vec3f(1.07,0.021,0.002),coarse);
  let color = (ruby+vec3f(1.12,0.208,0.014)*band)*blaze;
  let tear = bell((lid.x+0.023)*38.0);
  let paper = vec3f(0.86,0.76,0.63)*(0.86+0.24*grainy);
  let sclera = mix(vec3f(0.23,0.062,0.053),paper,smoothstep(0.01,0.10,-lid.x));
  let eyeball = mix(sclera,vec3f(0.012,0.001,0.002)+color,iris);
  let irisInk = mix(eyeball,vec3f(0.001,0.0003,0.0006),hole);
  let shadow = 0.35+0.65*smoothstep(0.003,0.084,-lid.x);
  let wet = irisInk*shadow;

  // Glazed reflections move independently of the pupil. The little paired
  // window is a much sharper cue for gaze than a broad specular lobe.
  let h = turn(lens-0.195*glance,0.42);
  let window = box(h-vec2f(-0.216,0.428),vec2f(0.139,0.046))-0.015;
  let pane = fill(window,px*5.0)*smoothstep(0.006,0.033,abs(h.x+0.131));
  let pint = length(h-vec2f(0.072,0.401));
  let spark = pane + 1.35*fill(pint-0.052,px*5.0) + 0.285*bell(pint*7.7);
  let catchLight = spark*vec3f(2.7,2.4,2.08) + vec3f(0.092,0.13,0.19)*bell((r-0.87)*11.0)*max(-angle.y,0.0);
  let glow = color*(1.0-hole)*iris*0.33 + catchLight + 0.09*tear;

  // Woodcut surround: tapering contour hatching follows the blink. A garnet
  // lozenge ties the two ends of each eye together across the cell boundary.
  let a = abs(p);
  let border = fill(a.y-0.476,px);
  let arch = a.y + 0.117*(1.0-cos(tau*p.x/1.46)) + 0.018*cos(7.0*p.x+id*8.0+0.75*t)*(1.0-smoothstep(0.55,0.73,a.x));
  let wave = arch + 0.07*lid.z*bell((p.y-0.13)*6.0);
  let pitch = wave*12.0;
  let width = 0.19+0.12*cos(16.0*arch-2.0*a.x)+0.055*eye.x;
  let grooves = line(fract(pitch)-0.5,width,12.0*px);
  let halo = line(lid.x-0.046,0.009,px);
  let frame = line(lid.x-0.072,0.0028,px);
  let stripes = grooves*smoothstep(0.083,0.125,lid.x)*border;
  let end = vec2f(0.73-a.x,a.y);
  let diamond = end.x+0.52*end.y-0.118;
  let stud = fill(diamond+0.038,px);
  let rays = line(diamond,0.006,px) + line(diamond+0.025,0.002,px);
  let trim = line(a.y-0.477,0.0047,px);
  let etch = saturate((halo+frame+stripes)*smoothstep(0.018,0.041,diamond)+rays+trim);
  let ink = vec3f(0.003,0.003,0.006);
  let cuts = mix(ink,paper,etch);
  let dye = mix(cuts,vec3f(0.60,0.004,0.012),stud);
  let relief = orb(p,lid) + 0.00086*etch+0.000073*grainy+0.0022*stud;
  return finish(mix(dye,wet,exposed),0.22*(1.0-exposed),mix(vec3f(0.25,0.001,0.002)*stud,glow,exposed),
                0.415-0.31*exposed,relief,0.16+0.43*exposed,0.16-0.095*exposed);
}`, [anatomy])

export default class extends ReliefMaterial {
  constructor(environment: Texture) {
    super(environment, 0.6)
    this.name = knotData.id
    this.segments = {
      along: 256,
      around: 64,
    }
    this.positionNode = positionGeometry.add(normalLocal.mul(bulge(uv(), time) as Node<'float'>))
    this.applyFinish(watch(uv(), positionGeometry, tubeEye(), positionView.length(), time))
    this.specularIntensity = 0.53
    this.clearcoatNormalNode = this.normalNode
  }
}
