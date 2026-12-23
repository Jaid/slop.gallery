import type {Texture} from 'three/webgpu'

import {vec3} from 'three/tsl'

import {knotCanvas} from '../../candidates/gpt_astra/lib/knotCanvas.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import knotData from './data.ts'

const cosmos = knotCanvas(/* wgsl */ `
fn sidereal(chart: vec2f, v: vec3f, t: f32, close: f32, pos: vec3f) -> vec4f {
  // An oblique section of the disk is sampled at five optical depths, back to front.
  let ray = under(v);
  // Bend the drift line over the knot: the galaxy centers don't form a straight chain.
  let atlas = chart*vec2f(16,2)+vec2f(0.11*cos(tau*chart.x*5.0),
    0.194*sin(tau*chart.x*3.0)+0.085*cos(tau*(chart.x*6.0+chart.y)));
  let aa = footprint(atlas);
  let deep = atlas-0.44*ray;
  let stream = sin(tau*(deep.y+0.28*sin(tau*deep.x/4.0+0.13*t)));
  let veil = cloud((pos.xz+pos.y*vec2f(0.65,-0.83))*7.0-ray+0.031*t);
  let sea = mix(vec3f(0.035,0.001,0.23),vec3f(0.001,0.11,0.43),0.5+0.5*stream);
  var light = vec3f(0.0007,0.001,0.009)+sea*sq(veil)*sq(1.0-abs(stream)*0.82);
  light += stars(deep,vec2f(45),0.38,0.09,t,aa)*0.6;
  for (var layer=0; layer<5; layer++) {
    let h = f32(layer)-2.0;
    let q = atlas-ray*(0.175-0.037*h);
    let staggered = vec2f(q.x+0.5*floor(q.y), q.y);
    let index = floor(staggered);
    let rnd = rand3(wrap(vec2f(index.x-floor(q.y*0.5),index.y),vec2f(16,2)));
    let flat = turn((fract(staggered)-0.5)*2.0, rnd.x*tau);
    let disk = flat*vec2f(1,1.0+0.94*rnd.z)*(1.0+0.43*sq(rnd.y));
    let r = length(disk);
    let spin = select(-1.0,1.0,rnd.y>0.5);
    let whirl = spin*(4.7*log(1.0+r*2.9)+0.13*t-0.65*close);
    let p = turn(disk,whirl);
    let dust = cloud(p*7.0+vec2f(30.0*rnd.x,0.48*h));
    let count = 2.0+floor(rnd.z*2.0);
    let angle = polar(p)*tau*count+3.4*dust+0.15*h;
    let arm = 0.5+0.5*cos(angle);
    let filament = 0.5+0.5*cos(2.0*angle+noise(p*15.0)*4.0);
    let knots = mix(0.5,noise(p*65.0),resolve(aa*125.0));
    let diskFade = (1.0-smoothstep(0.52,0.99,r))*exp(-0.49*h*h);
    let density = diskFade*sq(dust+0.23)*mix(0.35,1.6,knots);
    let armLight = density*(0.025+sq(arm)*(0.8+1.6*filament));
    let hydrogen = mix(vec3f(1.0,0.005,0.32),vec3f(0.27,0.04,0.83),rnd.y);
    let blue = mix(vec3f(0.095,0.14,1.36),vec3f(0.012,0.91,1.9),rnd.x);
    let ion = mix(hydrogen,blue,smoothstep(0.46,0.93,arm+0.31*dust-0.30*r-0.27*rnd.y));
    // Extinction on the inner edge of each arm cuts dark dust lanes through the starlight.
    let lane = sq(0.5+0.5*cos(angle+1.8))*smoothstep(0.38,0.74,dust);
    light *= 1.0-min(0.83,diskFade*lane*1.35);
    light += ion*armLight*(0.23+0.18*close) + hydrogen*0.075*density;
    let core = exp(-10.5*r)*exp(-h*h)*(0.41+1.36*rnd.x);
    light += vec3f(4.5,1.06,0.17)*core + vec3f(4.0,4.0,2.0)*core*core;
    light += vec3f(0.82,0.54,0.42)*armLight*exp(-7.0*r);
    if (layer==2) {
      let spike = turn(flat,0.28+0.38*v.x);
      let cross = min(abs(spike.x),abs(spike.y));
      let aligned = sq(saturate(0.75*v.z+0.64*cos(t*0.68+12.0*rnd.x)));
      let flare = exp(-r*4.3)*stroke(cross,0.005,aa*2.0);
      light += vec3f(1.64,1.19,0.86)*flare*aligned*diskFade;
      let grains = stars(p+0.5,vec2f(36),0.53,0.11,t,aa*4.0);
      light += grains*diskFade*(0.38+arm)*(0.3+1.7*close);
    }
  }
  light += stars(atlas-0.096*ray,vec2f(18),0.78,0.067,t,aa);
  light += stars(atlas-0.027*ray,vec2f(6),0.86,0.082,t,aa)*1.75;
  let edge = sq(1.0-v.z);
  light = light*(1.0-0.72*edge)+vec3f(0.018,0.12,0.63)*edge;
  return vec4f(light,edge);
}

// A compact diffraction pattern with approximately conserved flux below a pixel.
fn stars(q: vec2f, scale: vec2f, cutoff: f32, radius: f32, t: f32, aa: f32) -> vec3f {
  let cell = q*scale;
  let seed = rand3(wrap(floor(cell),vec2f(16,2)*scale));
  let d = abs(fract(cell)-0.5+(seed.xy-0.5)*0.47);
  let size = radius*(0.44+seed.y*0.78);
  let blur = min(0.23,aa*scale.x);
  let variance = size*size+blur*blur;
  let flicker = 0.77+0.33*sin(t*(1.0+seed.y*3.0)+seed.x*29.0);
  let pin = exp(-dot(d,d)/variance)*size*size/variance;
  let rays = exp(-min(d.x,d.y)/(size*0.21+blur))*exp(-length(d)*15.0)*size/(size+blur);
  let tint = mix(vec3f(0.42,0.68,1.0),vec3f(1.0,0.69,0.43),seed.x);
  return tint*flicker*(pin*3.6+rays*seed.y*1.9)*step(cutoff,seed.z)*resolve(aa*scale.x);
}
`)

export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.38)
    this.name = knotData.id
    const field = cosmos()
    this.colorNode = vec3(0.001, 0.002, 0.009)
    this.emissiveNode = field.rgb
    this.specularIntensity = 0.18
    this.roughness = 0.27
    this.clearcoat = 0.54
    this.clearcoatRoughnessNode = field.w.mul(0.08).add(0.045)
  }
}
