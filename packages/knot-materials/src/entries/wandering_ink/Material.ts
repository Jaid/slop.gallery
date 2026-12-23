import type {Texture} from 'three/webgpu'

import {positionGeometry, positionView, time, uv, wgslFn} from 'three/tsl'

import {fields} from '../../candidates/gpt_astra/lib/relief/fields.ts'
import {ReliefMaterial, tubeEye} from '../../candidates/gpt_astra/lib/relief/ReliefMaterial.ts'
import knotData from './data.ts'

// A continuous scroll rather than a repeating rectangular decal. All of the
// horizontal wavelengths, including the grain of the washes, close in 18 units.
const panorama = wgslFn(/* wgsl */`
fn panorama(uv: vec2f, p: vec3f, eye: vec3f, dist: f32, t: f32) -> mat4x4f {
  let st = loom(uv)*vec2f(18,2) + vec2f(0,0.015);
  let px = max(0.00005,0.67*length(fwidth(st)));
  let near = 1.0-smoothstep(1.0,3.8,dist);
  let row = fract(floor(st.y)*0.5);
  let q = vec2f(st.x+row*7.0,fract(st.y));
  let ray = eye.xy*(0.088+0.075*near)/(0.8+0.2*eye.z);
  let paper = cloud(p*190.0)*0.62+cloud(p*690.0)*0.38;
  let ivory = vec3f(0.97,0.864,0.68);
  let blue = vec3f(0.002,0.012,0.073);
  let ink = vec3f(0.002,0.006,0.021);
  var dye = mix(ivory,vec3f(0.67,0.81,0.84),smoothstep(0.66,1.04,q.y));

  // Cinnabar, gold leaf and thin drifting clouds.
  let sky = q - ray;
  let sun = vec2f(2.0*fract(0.5*sky.x)-1.0,sky.y-0.70-0.044*sin(0.51*t+sky.x*pi*2.0/3.0));
  let r = length(sun);
  let disc = fill(r-0.163+(paper-0.5)*0.005,px);
  let red = mix(vec3f(0.54,0.003,0.001),vec3f(1,0.056,0.009),smoothstep(-0.15,0.12,sun.y));
  dye = mix(dye,red,disc);
  var gold = line(r-0.179,0.0037,px) + line(r-0.193,0.0015,px);
  let haze = washGrain(vec2f(2.0*sky.x-0.22*t,sky.y*65.0),36.0);
  let mist = smoothstep(0.52,0.87,haze)*bell((sky.y-0.61)*8.0);
  dye = mix(dye,ivory,mist*0.68);

  // Three planes of crags. Ink pools against the upper edge and runs in
  // almost vertical strokes before dissolving into the valley mist.
  for (var i = 0; i < 3; i++) {
    let k = f32(i);
    let v = q - (0.62-0.22*k)*ray;
    let x = v.x + k*3.1;
    let massif = peaks(x,2.0)*0.60+peaks(x,4.0)*0.24+peaks(x,11.0)*0.10;
    let chip = peaks(x,31.0)*0.044+peaks(x,81.0)*0.02+peaks(x,180.0)*0.009;
    let h = 0.387 - k*0.097 + (massif+chip)*0.37;
    let d = h - v.y + (paper-0.5)*0.009;
    let coverage = fill(-d,px*1.6);
    let brush = washGrain(vec2f((x+0.37*v.y)*85.0,23.0*v.y),1530.0);
    let stroke = 0.35*peaks(x+0.39*v.y,36.0)+0.4*brush+0.25*paper;
    let edge = mix(vec3f(0.09,0.27,0.54),blue,k*0.5);
    let fog = smoothstep(0.01,0.22,d+0.084*(stroke-0.5)+0.026*sin(v.y*68.0+sin(x*pi-0.82*t)));
    let wash = mix(edge*(0.5+stroke),vec3f(0.48,0.66,0.76),fog*(0.88-0.17*k));
    dye = mix(dye,wash,coverage);
    gold = mix(gold,0.0,coverage) + line(d,0.0024,px*1.6)*smoothstep(0.35,0.62,massif)*0.86;
  }

  // Lacquered water with broken reflections under each sun.
  let river = fill(q.y-0.236,px);
  let ripple = washGrain(vec2f(11.0*q.x,175.0*q.y+1.9*t),198.0);
  let wave = washGrain(vec2f(q.x*4.0-0.28*t,103.0*q.y+0.55*t),72.0);
  let riverDye = mix(blue,vec3f(0.46,0.69,0.74),smoothstep(0.06,0.25,q.y+0.045*(ripple-0.5)));
  dye = mix(dye,riverDye*(0.73+wave*0.45),river);
  gold = mix(gold,smoothstep(0.52,0.8,ripple)*bell(sun.x*4.3)*1.32,river);

  // Islands and miniature black pines along the near bank.
  let foot = bank(q.x);
  let grove = max(pine(q,13.0,px),pine(q,24.0,px));
  let land = max(fill(q.y-foot,px),grove);
  dye = mix(dye, mix(blue,ink,grove),land);
  gold = gold*(1.0-land)+line(q.y-foot,0.0025,px)*0.78*(1.0-grove);

  // A lantern in a small pagoda on each headland. Upturned eaves are
  // delineated by a sliver of gold that only resolves on approach.
  let site = vec2f(2.0*fract(0.5*q.x+0.29)-1.0,q.y-0.207);
  let shrine = pagoda(site,px);
  dye = mix(dye,ink,shrine.x);
  gold = mix(gold,shrine.y,shrine.x);

  // A migrating chevron of geese. The hinge of each wing is at the body.
  var flock = 0.0;
  for (var j = -2; j <= 2; j++) {
    let i = f32(j);
    let center = vec2f(0.64-0.084*abs(i)+0.078*t,0.756+0.038*i+0.022*sin(0.8*t));
    let b = vec2f(fract(0.5*(sky.x-center.x)+0.5)*2.0-1.0,sky.y-center.y);
    let wing = abs(b.x);
    let arch = wing*(0.73+0.44*sin(3.2*t+2.6*i)-10.0*wing);
    let width = 0.0061*saturate(1.0-wing*19.0);
    flock = max(flock,line(b.y-arch,width,px));
  }
  dye = mix(dye,ink,flock);
  gold *= 1.0-flock;

  // A cobalt and gold wave border hides the top and bottom of the scroll.
  let edge = min(q.y,1.0-q.y);
  let fret = fill(edge-0.052,px);
  let fan = length(vec2f((fract(9.0*q.x)-0.5)/9.0,edge));
  let lace = line(fan-0.048,0.0022,px) + line(fan-0.034,0.0018,px) + line(fan-0.021,0.0015,px);
  dye = mix(dye,blue,fret);
  gold = saturate(mix(gold,lace*0.85,fret)+line(edge-0.053,0.005,px)+line(edge-0.064,0.0018,px));
  dye = mix(dye,vec3f(1,0.53,0.105),gold)*(0.88+0.22*paper);
  let glint = bell((eye.x+0.42*eye.y-0.28)*5.0);
  let lamp = shrine.z*(0.64+0.36*pulse(t*3.0+q.x*pi));
  let glow = vec3f(0.95,0.43,0.07)*(gold*(0.14+0.62*glint) + lamp);
  return finish(dye,gold*0.94,glow,0.32-0.14*gold,0.00011*paper+0.00045*gold,0.53,0.105);
}

fn washGrain(p: vec2f, period: f32) -> f32 {
  let x = p.x-period*floor(p.x/period);
  let a = grain(vec2f(x,p.y));
  let b = grain(vec2f(x-period,p.y));
  return mix(a,b,smoothstep(period-1.0,period,x));
}
fn peaks(x: f32, scale: f32) -> f32 {
  let u = x*scale;
  let i = floor(u);
  let a = wrap(vec2f(i,i+1.0),vec2f(18.0*scale));
  return mix(hash2(vec2f(a.x,scale)),hash2(vec2f(a.y,scale)),mix(fract(u),smoothstep(0.0,1.0,fract(u)),0.56));
}
fn bank(x: f32) -> f32 {
  let shore = 0.077 + 0.128*peaks(x,1.0) + 0.03*peaks(x,5.0);
  let bluff = 0.22*bell(8.0*(fract(0.5*x+0.29)-0.5));
  return max(shore,bluff)+0.015*peaks(x,25.0);
}
fn pagoda(q: vec2f, px: f32) -> vec3f {
  let x = abs(q.x);
  var outline = box(q-vec2f(0.0,0.012),vec2f(0.085,0.022));
  outline = min(outline,segment(q,vec2f(0,0.265),vec2f(0,0.351))-0.0035);
  var leaf = line(length(q-vec2f(0,0.326)),0.0092,px);
  var windows = 0.0;
  for (var j = 0; j < 3; j++) {
    let level = f32(j);
    let y = q.y - 0.086 - 0.082*level;
    let span = 0.115 - 0.012*level;
    let z = x/span;
    let lintel = y-0.024*pow(z,4.0);
    let roof = max(x-span,max(-lintel,lintel-0.018-0.053*sq(1.0-z)));
    let wall = box(vec2f(x,y+0.036),vec2f(span*0.49,0.045));
    let lamp = box(vec2f(abs(x-0.018),y+0.027),vec2f(0.007,0.012));
    outline = min(outline,min(roof,wall));
    leaf = max(leaf,line(lintel-0.006,0.0026,px)*fill(x-span,px));
    windows = max(windows,fill(lamp,px));
  }
  return vec3f(fill(outline,px),leaf,windows);
}
fn pine(q: vec2f, density: f32, px: f32) -> f32 {
  let trunk = (floor(q.x*density)+0.5)/density;
  let soil = bank(trunk);
  let seed = peaks(trunk,density);
  let h = min(2.6/density,0.038+0.19*sq(seed));
  let y = (q.y-soil+0.013)/h;
  let x = abs(q.x-trunk+0.025*h*sin(5.0*y));
  let branch = fract(y*6.0+seed);
  let width = (0.37+0.62*sq(1.0-branch))*(1.0-y)*0.154;
  let cut = max(x-h*(width+0.008),max(-y,y-1.0)*h);
  return fill(cut,px)*smoothstep(0.135,0.205,soil);
}`, [fields])

export default class extends ReliefMaterial {
  constructor(environment: Texture) {
    super(environment, 0.84)
    this.name = knotData.id
    this.applyFinish(panorama(uv(), positionGeometry, tubeEye(), positionView.length(), time))
  }
}
