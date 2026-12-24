import type {Texture} from 'three/webgpu'

import {knotCanvas, knotRelief} from '../../candidates/gpt_astra/lib/knotCanvas.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {proceduralNormal} from '../../lib/proceduralNormal.ts'
import knotData from './data.ts'

// Four candidates on a staggered lattice. Keep only the low frequencies in the
// vertex field: a large bloom spans about 18 by 32 mesh intervals.
const planting = /* wgsl */ `
fn rosette(chart: vec2f, i: i32) -> vec3f {
  let q = chart*vec2f(15,2)+vec2f(0.19,0.5);
  let y = floor(q.y)+f32(i/2);
  let x = floor(q.x-y*0.5)+f32(i%2)+y*0.5;
  let seed = sin(6.2831853*(x*7.0/15.0+y*0.5));
  return vec3f((q-vec2f(x,y))*vec2f(1,0.87),seed);
}
fn bloom(seed: f32, t: f32, close: f32) -> f32 {
  return 0.3+0.36*close+0.29*sin(0.83*t+seed*3.0);
}
fn budHeight(p: vec2f, seed: f32, open: f32) -> f32 {
  let r = length(p);
  let a = atan2(p.y,p.x+0.00001);
  let dome = 0.021+0.004*open;
  let flute = sin(6.0*a+seed+8.0*r+open)*smoothstep(0.055,0.24,r);
  return (dome+0.007*flute)*(1.0-smoothstep(0.25,0.645,r))-0.013*exp(-54.0*r*r);
}
`
const gardenHeight = knotRelief(/* wgsl */ `
fn garden(chart: vec2f, t: f32, close: f32) -> f32 {
  var rise = 0.0;
  for (var i=0; i<4; i++) {
    let p = rosette(chart,i);
    rise = max(rise,budHeight(p.xy,p.z,bloom(p.z,t,close)));
  }
  return rise;
}
${planting}`)
const petals = knotCanvas(/* wgsl */ `
fn peony(chart: vec2f, v: vec3f, t: f32, close: f32, pos: vec3f) -> vec4f {
  let aa = footprint(chart*vec2f(15,1.74));
  var color = vec3f(0.18,0.002,0.024);
  var relief = 0.0;
  var best = -1.0;
  for (var i=0; i<4; i++) {
    let flower = rosette(chart,i);
    let seed = flower.z;
    let open = bloom(seed,t,close);
    let p = flower.xy;
    let height = budHeight(p,seed,open);
    let r = length(p);
    let a = polar(p);
    // Scalloped outer petals overlap adjacent blooms in the valleys.
    let weight = 0.605-r+0.041*cos(tau*9.0*a+seed+open);
    if (weight>best && r<0.655) {
      best = weight;
      let pink = mix(vec3f(0.87,0.023,0.124),vec3f(1.0,0.15,0.093),0.5+0.5*seed);
      let heart = vec3f(0.17,0.0007,0.029);
      let blush = mix(vec3f(1.22,0.33,0.57),vec3f(1.35,0.995,0.83),seed*0.42+0.5);
      let ripple = noise(p*31.0+seed);
      var ink = heart;
      var ridge = 0.0;
      // Each successive corolla slips beneath its neighbor and curls over at the lip.
      for (var k=0; k<6; k++) {
        let level = f32(k);
        let size = 0.633-level*0.099+0.024*open;
        let rr = length(p-v.xy*(0.012+0.004*level));
        let count = 10.0-level;
        let arc = a*count+level*0.382+seed*1.63+(rr-size)*(2.1+1.5*open)+0.48*open;
        let s = fract(arc)*2.0-1.0;
        let curve = sqrt(max(0.0,1.0-s*s));
        let rib = cos(arc*tau*9.0+4.0*ripple);
        let irregular = 0.011*(ripple-0.5)+0.007*cos(a*tau*17.0+level);
        let lip = size-0.105*(1.0-curve)+irregular+0.017*s;
        let depth = lip-rr;
        let mask = fill(-depth,aa*1.23);
        let edge = exp(-sq(depth*86.0));
        let roll = exp(-sq((depth-0.023)*31.0));
        let vein = rib*resolve(aa*count*9.0/max(0.19,rr*tau));
        let shadow = smoothstep(0.0,0.11,depth);
        let light = saturate(0.42+0.32*curve+0.18*roll-0.73*shadow+0.11*s);
        let nacre = mix(heart,pink,smoothstep(0.03,0.6,light));
        let pigment = mix(nacre,blush,sq(light)*(1.04-0.118*level));
        let fiber = 0.99+0.056*vein+0.044*(ripple-0.5);
        let face = pigment*fiber*(0.57+0.49*light)+edge*vec3f(0.33,0.165,0.14);
        ink = mix(ink,face,mask);
        ridge = mix(ridge,0.0058*light+0.0026*roll+0.0013*edge+0.00024*vein,mask);
      }
      let bud = smoothstep(0.034,0.094,r-0.021*open);
      // Foreshortened gilt anthers on hair-thin filaments.
      let pollen = a*23.0+0.41*r+seed;
      let thread = (fract(pollen)-0.5)*tau*r/23.0;
      let tip = 0.043+0.038*open+0.013*sin(tau*a*9.0);
      let grain = fill(length(vec2f(thread,r-tip))-0.0065,aa);
      let stamen = max(grain,stroke(thread,0.0019,aa)*fill(r-tip,aa));
      let center = mix(heart,ink,bud);
      color = mix(center,vec3f(1.4,0.53,0.038)*(0.42+grain),stamen);
      color *= 0.28+0.72*smoothstep(-0.018,0.21,weight);
      relief = height+ridge*bud+0.0017*grain;
    }
  }
  return vec4f(color,relief);
}
${planting}`)

export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.72)
    this.name = knotData.id
    this.segments = {
      along: 256,
      around: 64,
    }
    this.positionNode = gardenHeight()
    const flower = petals()
    this.colorNode = flower.rgb
    this.normalNode = proceduralNormal(flower.w, 0.77)
    this.roughness = 0.54
    this.sheen = 0.34
    this.sheenColor.set(0xFF_BD_CE)
    this.sheenRoughness = 0.48
    this.emissiveNode = flower.rgb.mul(0.125)
  }
}
