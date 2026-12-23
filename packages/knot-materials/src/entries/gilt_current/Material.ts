import type {Texture} from 'three/webgpu'

import {knotCanvas} from '../../candidates/gpt_astra/lib/knotCanvas.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {proceduralNormal} from '../../lib/proceduralNormal.ts'
import knotData from './data.ts'

const makie = knotCanvas(/* wgsl */ `
fn pond(chart: vec2f, v: vec3f, t: f32, close: f32, pos: vec3f) -> vec4f {
  let water = chart*vec2f(18,4)+vec2f(0.0,0.5+0.16*sin(tau*chart.x*4.0-0.31*t));
  let aa = footprint(water);
  let wave = tau*(water.y*0.5+0.21*sin(water.x*tau/6.0-t*0.26));
  let lake = sq(0.5+0.5*sin(wave+1.6*noise(pos.xy*6.0+pos.z)));
  let ink = mix(vec3f(0.022,0.0004,0.001),vec3f(0.68,0.009,0.002),lake);
  let flash = sq(saturate(0.48-0.64*v.x+0.41*v.y+0.16*sin(wave)));
  let leaf = vec3f(1.0,0.56,0.11)*(0.65+1.45*flash);

  // Seigaiha: each new row hides the foot of the scallops just above it.
  let q = water*vec2f(2.0,2.0);
  let width = aa*2.15;
  let row = floor(q.y);
  let x = fract(q.x+row*0.5)-0.5;
  let y = fract(q.y)*0.5;
  let top = length(vec2f(x,y));
  let lower = length(vec2f(abs(x)-0.5,y-0.5));
  let rings = select(top,lower,lower<0.5);
  let bands = stroke(fract(rings*8.0)-0.5,0.067,width*8.0)*resolve(width*7.0);
  let pattern = max(bands,stroke(rings-0.49,0.017,width));
  var gold = pattern*(0.14+0.37*flash+0.16*close)*(1.0-0.64*lake);
  // Gold powder embedded in long clouds, both across and between the wave crests.
  let sand = water*vec2f(72,40);
  let rnd = rand3(wrap(floor(sand),vec2f(1296,160)));
  let dust = fill(length(fract(sand)-0.5)-0.26,aa*55.0)*resolve(aa*33.0);
  gold = max(gold, dust*smoothstep(0.37,0.99,lake)*step(0.69,rnd.y));
  // Where the visitor faces the lacquer, a drop wakes three expanding gold rings.
  let rain = water*vec2f(0.5,0.5);
  let drop = rand3(wrap(floor(rain),vec2f(9,2)));
  let age = fract(t*0.42+drop.y);
  let radial = length((fract(rain)-0.5+(drop.xz-0.5)*0.19)*vec2f(2,1));
  let crest = radial-0.39*age;
  let ring = stroke(crest,0.0035,aa)+0.66*stroke(crest+0.036,0.002,aa)+0.37*stroke(crest+0.082,0.003,aa);
  let ripple = smoothstep(0.03,0.17,age)*(1.0-smoothstep(0.51,0.96,age));
  gold = max(gold,saturate(ring)*ripple*close*sq(v.z));
  var base = mix(ink,leaf,gold);

  // Adjacent streams travel at different speeds. All identity and motion phases close on the tube.
  let run = floor(water.y);
  let speed = 0.125+0.032*cos(tau*run*0.25);
  let drift = water.x-speed*t+run*0.5+0.084*close*cos(t+run*1.570796);
  let tag = rand3(wrap(vec2f(floor(drift)-floor(run/4.0)*2.0,run),vec2f(18,4)));
  let beat = t*(2.9+1.6*tag.y)+tag.x*23.0+0.44*close;
  let size = 0.85+0.22*tag.z;
  let local = (vec2f(fract(drift),fract(water.y))-0.5)*vec2f(1,0.48);
  let p = turn(local, 0.10*sin(beat*0.5)+0.26*(tag.x-0.5))/size;
  let belly = p.x;
  let bend = sq(saturate((0.31-belly)*1.48));
  let spine = sin(beat+belly*8.0)*(0.007+0.067*bend);
  let dy = p.y-spine;
  let flank = abs(dy);
  let f = aa/size;
  let fish = vec2f(belly,dy);

  // A forked tail, paired trailing fins and a nearly circular shoulder.
  let tail = saturate((-belly-0.17)/0.25);
  let fan = flank-0.018-0.097*tail*tail;
  let notch = -belly-0.318-0.091*smoothstep(0.0,0.093,flank);
  let caudal = max(max(fan,notch),belly+0.18);
  let flutter = 0.62+0.17*cos(beat);
  let wing = turn(vec2f(belly-0.051,flank-0.103),flutter);
  let fin = (length(wing*vec2f(0.365,1))-0.041);
  let hip = turn(vec2f(belly+0.102,flank-0.054),0.44);
  let ventral = length(hip*vec2f(0.29,1))-0.022;
  let fins = min(min(fin,ventral),caudal);
  let halfBody = 0.018+0.086*smoothstep(-0.219,0.075,belly);
  let body = select(max(flank-halfBody,-belly-0.212),
    length(vec2f((belly-0.082)*0.593,dy))-0.104,belly>0.082);
  let barbel = segment(vec2f(belly,flank),vec2f(0.24,0.026),vec2f(0.275,0.071));
  let line = min(min(body,fins),barbel-0.002);
  let window = 1.0-smoothstep(0.211,0.24,abs(local.y));
  let shadow = window*fill(line-0.012,0.034);
  base *= 1.0-0.79*shadow;
  gold *= 1.0-shadow;
  let ivory = vec3f(1.08,0.92,0.71);
  let sumi = vec3f(0.004,0.004,0.009);
  let hi = vec3f(1.02,0.032,0.004);
  let rays = select(wing.y/max(0.04,0.18-wing.x),polar(vec2f(-belly-0.135,flank)),belly< -0.17);
  let silk = (0.76+0.24*cos(tau*16.0*rays)*resolve(f*64.0));
  let finsColor = mix(ivory,hi,0.33*smoothstep(0.04,0.16,flank))*silk;
  let wash = cloud(fish*vec2f(12,17)+tag.xy*16.0);
  let crown = length(fish-vec2f(0.17,0.0));
  let red = max(fill(crown-0.061,f),smoothstep(0.52,0.588,wash));
  let spots = smoothstep(0.58,0.65,cloud(fish*23.0+tag.yz*32.0))*step(0.34,tag.z);
  var scales = mix(mix(ivory,hi,red),sumi,spots);
  let brocade = turn(fish,0.04)*vec2f(49,62);
  let b = abs(fract(brocade.y+floor(brocade.x)*0.5)-0.5);
  let scale = stroke(fract(brocade.x)-0.28-1.8*b*b,0.058,50.0*f)*resolve(37.0*f);
  let gill = length(fish-vec2f(0.212,0))-0.109;
  let scalesMask = smoothstep(-0.15,0.01,belly)*smoothstep(0.0,0.02,gill);
  let trim = max(scale*scalesMask*0.55,stroke(gill,0.002,f));
  scales *= 1.04-0.42*saturate(flank/halfBody);
  scales = mix(scales,leaf,trim);
  let eye = length(vec2f(belly-0.196,flank-0.05));
  scales = mix(scales,leaf,fill(eye-0.024,f));
  scales = mix(scales,sumi,fill(eye-0.016,f));
  scales = mix(scales,ivory,fill(length(vec2f(belly-0.201,flank-0.045))-0.004,f));
  let coat = fill(body,f);
  let mask = fill(line,f)*window;
  base = mix(base,mix(finsColor,scales,coat),mask);
  gold = mix(gold,trim*coat,mask);
  let edge = max(stroke(line,0.0048,f),stroke(body,0.0026,f))*window;
  return vec4f(mix(base,leaf,edge),max(gold,edge));
}
`)

export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.67)
    this.name = knotData.id
    const print = makie()
    this.colorNode = print.rgb
    this.emissiveNode = print.rgb.mul(print.w.mul(0.17).add(0.12))
    this.roughnessNode = print.w.mul(-0.16).add(0.4)
    this.metalnessNode = print.w.mul(0.88)
    this.normalNode = proceduralNormal(print.w, 0.00046)
    this.specularIntensity = 0.26
    this.clearcoat = 0.76
    this.clearcoatRoughness = 0.087
  }
}
