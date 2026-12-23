import type {Texture} from 'three/webgpu'

import {normalLocal, positionGeometry, positionView, time, uv, wgslFn} from 'three/tsl'

import {fields} from '../../candidates/gpt_astra/lib/relief/fields.ts'
import {ReliefMaterial, tubeEye} from '../../candidates/gpt_astra/lib/relief/ReliefMaterial.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import knotData from './data.ts'

const orrery = wgslFn(/* wgsl */`
fn orrery(uv: vec2f, p: vec3f, n: vec3f, look: vec3f, eye: vec3f, dist: f32, t: f32) -> mat4x4f {
  let near = 1.0-smoothstep(0.9,4.2,dist);
  let st = loom(uv);
  let q = vec2f(st.x*14.0-0.042,st.y*2.0-0.16+st.x*3.0+0.12*sin(tau*5.0*st.x));
  let ray = eye.xy*(0.59+0.36*near)/sqrt(1.0+eye.z*eye.z);
  let shell = refract(-look,normalize(n),0.72);
  let gas = nebula(p,shell,t);

  // A cylinder of little inclined star disks. Overlap the planes in depth,
  // keeping foreground stars clear of the absorption lanes in the arms.
  let plane = q-ray*0.153;
  let px = max(0.00001,0.64*length(fwidth(plane)));
  let distant = lights(q-ray*0.47,38.0,0.19,t,0.0);
  let medium = lights(q-ray*0.167,19.0,0.31,t,0.0);
  let bright = lights(q-ray*0.053,6.0,0.77,t,1.0);
  let disk = island(plane,eye,px,t);
  let space = vec3f(0.001,0.0013,0.02) + gas + distant*0.83;
  let radiance = space*disk.w+disk.rgb+medium*0.67+bright;
  let rim = pow(1.0-eye.z,3.0);
  let sky = radiance*(1.0-0.8*rim) + rim*vec3f(0.092,0.045,0.34);
  return finish(vec3f(0.004,0.003,0.022),0.73,sky,0.18,0.0,0.33,0.065);
}

// Integrate emission and extinction along the ray bent by the black glass.
// A sheared volume keeps the clouds from boiling in screen space.
fn nebula(p: vec3f, ray: vec3f, t: f32) -> vec3f {
  var sum = vec3f(0);
  var through = 1.0;
  let drift = vec3f(0.014,-0.009,0.019)*t;
  let source = p*5.9 + drift;
  let curl = cloud(source*0.64+2.7);
  for (var i = 0; i < 12; i++) {
    let x = source + ray*(0.12+f32(i)*0.103);
    let q = x + sin(x.yzx*1.7+drift)*0.23 + curl*0.56;
    let low = cloud(q);
    let grainy = cloud(q*2.53+3.1)+0.57*cloud(q*5.22-7.9);
    let fog = smoothstep(0.48,0.91,low*0.65+0.245*grainy);
    let silk = bell(14.0*(low+0.28*grainy-0.858));
    let hue = smoothstep(0.36,0.62,curl+0.21*(low-0.5));
    let pink = mix(vec3f(0.088,0.002,0.34),vec3f(0.68,0.003,0.135),low);
    let blue = mix(vec3f(0.023,0.019,0.25),vec3f(0.004,0.49,1.52),sq(low));
    let scatter = mix(pink,blue,hue);
    sum += through*scatter*(0.012*fog + 0.30*fog*sq(fog) + 0.24*silk*fog);
    through *= 1.0-0.28*fog;
  }
  return sum;
}

// The winding law is logarithmic. Evaluate the equivalent spiral in Cartesian
// coordinates so the nebular texture has no atan seam at the back of a disk.
fn island(q: vec2f, eye: vec3f, px: f32, t: f32) -> vec4f {
  let id = floor(q);
  let cell = wrap(vec2f(id.x,id.y-floor(id.x*3.0/14.0)),vec2f(14,2));
  let seed = hash2(cell);
  let rnd = hash2(cell+vec2f(19,3));
  let center = 0.5+vec2f(seed-0.5,rnd-0.5)*0.157;
  let xy = (fract(q)-center)*vec2f(1.14,1);
  let tilt = turn(xy,seed*tau+0.28*eye.x);
  let flatten = 0.99+0.73*sq(rnd) + 0.21*eye.y;
  let p = vec2f(tilt.x,tilt.y*flatten);
  let r = length(p);
  let handedness = select(-1.0,1.0,seed>0.48);
  let a = handedness*(2.93*log(r+0.046)-0.25*t) + seed*23.0;
  let spiral = turn(p,a);
  let arms = abs(spiral.y)+0.011*(grain(spiral*52.0)-0.5);
  let tail = 1.0-smoothstep(0.18,0.435,r);
  let veil = smoothstep(0.04,0.14,r);
  let whirl = turn(spiral,0.41);
  let knots = grain(spiral*25.0+5.0)*0.58+grain(spiral*76.0)*0.42;
  let dust = bell((abs(whirl.y)-0.01)*38.0)*veil;
  let strand = bell(arms/(0.021+0.16*r+px));
  let stars = pow(grain(p*134.0),9.0)*(1.0-smoothstep(0.002,0.013,px));
  let haze = mix(vec3f(0.14,0.093,0.89),vec3f(0.007,0.62,2.1),knots);
  let nebulae = mix(haze,vec3f(1.0,0.045,0.36),smoothstep(0.57,0.85,knots));
  let cloudlets = (0.043+2.10*strand)*(0.17+2.2*sq(knots))+stars*3.0;
  let disk = nebulae*cloudlets*tail*(1.0-0.89*dust);
  let core = vec3f(1.0,0.39,0.13)*2.1*bell(r*11.0) + vec3f(3.2,2.1,1.5)*bell(r*34.0);
  let flare = vec3f(1,0.66,0.45)*bell(length(xy*vec2f(5,150)))*0.8;
  let gate = smoothstep(0.06,0.114,rnd)*(1.0-smoothstep(0.37,0.425,length(xy)));
  return vec4f((core+disk+flare)*gate,1.0-gate*tail*(0.6+0.38*dust));
}

fn lights(q: vec2f, size: f32, threshold: f32, t: f32, rays: f32) -> vec3f {
  let coord = q*size;
  let i = floor(coord);
  let id = wrap(vec2f(i.x,i.y-floor(i.x*3.0/14.0)),vec2f(14,2)*size);
  let h = hash2(id);
  let k = hash2(id+vec2f(4,17));
  let d = fract(coord)-0.5-vec2f(k-0.5,fract(18.47*h)-0.5)*(0.71-0.43*rays);
  let r = length(d);
  let pixel = min(0.35,length(fwidth(coord))*0.33);
  let radius = mix(0.061,0.024,rays)*(0.64+k);
  let twinkle = 0.48+0.52*pulse(43.2*k+t*(1.2+2.3*h));
  let dotLight = bell(r/(radius+pixel))*radius/(radius+pixel);
  let streak = bell(min(abs(d.x),abs(d.y))/(0.007+pixel)) * bell(8.7*r);
  let flare = rays*(streak*0.38+bell(12.0*r)*0.14);
  let color = mix(vec3f(0.48,0.69,1),vec3f(1,0.51,0.29),smoothstep(0.52,0.78,k));
  let fade = 1.0-smoothstep(0.24,1.2,length(fwidth(coord)));
  let alpha = step(threshold,h)*fade*twinkle*(1.0-smoothstep(0.12+0.17*rays,0.145+0.19*rays,r));
  return color*alpha*(dotLight+flare)*(2.7+5.7*rays);
}`, [fields])

export default class extends ReliefMaterial {
  constructor(environment: Texture) {
    super(environment, 0.39)
    this.name = knotData.id
    this.applyFinish(orrery(uv(), positionGeometry, normalLocal, viewerFrame().view, tubeEye(), positionView.length(), time))
  }
}
