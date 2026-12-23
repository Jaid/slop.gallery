import type {Texture} from 'three/webgpu'

import {vec3} from 'three/tsl'

import {knotCanvas} from '../../candidates/gpt_astra/lib/knotCanvas.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import knotData from './data.ts'

const metropolis = knotCanvas(/* wgsl */ `
fn city(chart: vec2f, v: vec3f, t: f32, close: f32, pos: vec3f) -> vec4f {
  // The district winds twice around the knot. The service decks hide the join
  // between the bottom of the city and the top of the atmosphere.
  let q = chart*vec2f(18,2)+vec2f(0,chart.x*2.0+0.058*sin(tau*chart.x*6.0));
  let ray = under(v);
  let aa = footprint(q);
  let far = q-0.296*ray;
  let plum = vec3f(0.205,0.003,0.28);
  let ice = vec3f(0.003,1.09,2.1);
  let neon = vec3f(2.2,0.005,0.33);
  let black = vec3f(0.001,0.001,0.008);
  let u = fract(far.x*0.5);
  let y = fract(far.y);
  let haze = exp(-sq((y-0.48)*5.7));
  var sky = black+plum*haze*0.9;
  let dust = far*23.0;
  let sparkle = rand3(wrap(floor(dust),vec2f(414,46)));
  let spark = length(fract(dust)-0.25-0.5*sparkle.xy);
  sky += vec3f(0.52,0.64,1.0)*step(0.86,sparkle.z)*stroke(spark,0.054,aa*23.0)*resolve(aa*19.0);
  let fringe = exp(-sq((y-0.886)*28.0))*sq(sin(tau*far.x/3.0+0.38*t));
  sky += ice*fringe*0.085;
  let sunset = vec2f(2.0*u-1.0,y-0.605);
  let disk = length(sunset);
  let stripes = stroke(fract(sunset.y*24.0)-0.5,0.19,aa*19.0);
  let sun = fill(disk-0.166,aa)*(1.0-stripes*fill(sunset.y+0.009,aa));
  let core = mix(neon,vec3f(2.3,1.14,0.13),smoothstep(-0.02,0.157,sunset.y));
  sky += core*(sun+0.31*exp(-sq(disk*4.8)));
  sky += neon*0.28*exp(-sq((y-0.515)*12.0));
  // Three planes of offices, rooftop beacons and luminous elevator shafts.
  var light = sky;
  for (var layer=0; layer<3; layer++) {
    let h = f32(layer);
    let plane = q-ray*(0.223-0.071*h);
    let per = 13.0-4.0*h;
    let at = vec2f(plane.x*per+13.2*h,plane.y);
    let id = wrap(floor(at),vec2f(18.0*per,2));
    let seed = rand3(id+47.0*h);
    let x = fract(at.x)-0.5;
    let level = fract(at.y);
    let tall = seed.x*seed.x;
    let height = 0.53+0.204*tall-0.124*h+0.073*h*tall;
    let width = 0.34+0.15*seed.y;
    let tip = vec2f(x/per,level-height);
    let block = max((abs(x)-width)/per,tip.y);
    let top = box(tip-vec2f(0,0.011),vec2f(0.18/per,0.018));
    let d = min(block,top);
    let fog = 1.0-smoothstep(0.0,0.75,level);
    let mask = fill(d,aa)*smoothstep(0.0,0.058,level);
    let skyscraper = mix(vec3f(0.019,0.014,0.099),black,h*0.5);
    let tint = mix(ice,neon,smoothstep(0.17,0.84,seed.z));
    let glass = tint*0.053*exp(-sq((x+0.26)*7.0))*seed.z;
    var face = skyscraper+glass+plum*0.085*fog;
    let cols = 4.0+floor(5.0*seed.y);
    let stories = 62.0-11.0*h;
    let grid = vec2f((x+0.5)*cols,level*stories);
    let office = rand3(floor(grid)+id*197.0);
    let occupied = smoothstep(0.54,0.7,office.z+0.072*sin(t*office.y+office.x*36.0));
    let window = box(fract(grid)-0.5,vec2f(0.29,0.21));
    let pixels = aa*max(stories,cols*per);
    let lit = mix(0.078,occupied*fill(window,pixels),resolve(pixels*0.67));
    let warm = mix(0.35,step(0.65,office.y),resolve(pixels*0.67));
    let lamp = mix(tint,vec3f(1.0,0.63,0.16),warm);
    face += lamp*lit*step(0.018,level)*fill(block+0.009,aa)*(0.24+0.98*close)*(0.43+h*0.28);
    let strip = (x+width-0.094)/per;
    let outline = max(abs(strip)-0.0025,level-height+0.012);
    let lift = fract(t*0.136+seed.x)-level;
    let shaft = (0.32*exp(-abs(strip)*108.0)+fill(outline,aa))*(0.38+1.6*exp(-sq(lift*42.0)));
    face += tint*shaft*smoothstep(0.45,0.91,seed.y);
    light = mix(light,face,mask);
    let antenna = segment(tip,vec2f(0),vec2f(0,0.067));
    let point = length(tip-vec2f(0,0.067));
    let mast = step(0.58,seed.x);
    light = mix(light,black,stroke(antenna,0.0016,aa)*mast);
    let beacon = 0.5+0.5*sin(t*4.8+seed.z*16.0);
    light += neon*mast*(0.24+beacon)*(exp(-85.0*point)+fill(point-0.006,aa));
  }
  // Backlit hanging logograms. Each sign is assembled from a different set of strokes.
  let front = q-ray*0.046;
  let tile = front*vec2f(2,1);
  let seed = rand3(wrap(floor(tile),vec2f(36,2)));
  let board = (fract(tile)-vec2f(0.22+0.55*seed.x,0.35+0.185*seed.y))*vec2f(0.5,1.0);
  let panel = box(board,vec2f(0.047,0.145));
  let signColor = mix(ice,neon,step(0.44,seed.y));
  let line = clamp(floor(board.y/0.084+1.5),0.0,2.0);
  let glyph = vec2f(board.x,board.y-(line-1.0)*0.084);
  let symbol = ideogram(glyph,rand3(vec2f(line,seed.z*1041.0)),aa);
  let signOn = 0.84+0.16*cos(t*4.0+line+seed.x*45.0);
  let glow = exp(-abs(panel)*37.0);
  let enabled = smoothstep(0.21,0.27,seed.z);
  let paint = black+signColor*(0.064+1.52*symbol)*signOn;
  light = mix(light,paint,fill(panel,aa)*enabled);
  light += signColor*(0.24*glow+stroke(panel,0.003,aa))*enabled;

  // Opposing traffic on a double-decker causeway. Hot headlights leave a soft, directional tail.
  let road = q-ray*0.016;
  let dy = fract(road.y+0.32)-0.5-0.042*sin(road.x*tau/3.0);
  light *= 0.18+0.82*smoothstep(0.091,0.113,abs(dy));
  light += ice*(0.96*stroke(abs(dy)-0.1,0.003,aa)+0.145*exp(-abs(abs(dy)-0.1)*113.0));
  for (var i=0; i<6; i++) {
    let side = select(-1.0,1.0,i>2);
    let lane = f32(i)-2.5;
    let d = abs(dy-lane*0.029);
    let speed = 0.64+0.116*f32(i);
    let flow = road.x*side*(2.0+abs(lane)*2.0)-speed*t+lane*17.0;
    let tail = fract(flow);
    let lamps = mix(vec3f(2.46,0.049,0.001),ice,0.5+0.5*side);
    let car = stroke(d,0.0043,aa)*exp(-3.9*tail);
    let bloom = exp(-d*108.0)*(0.08+0.61*exp(-sq(3.0*tail)));
    light += lamps*(bloom+car*4.0);
  }
  let edge = sq(1.0-v.z);
  return vec4f(light*(1.0-0.37*edge)+ice*0.185*edge,1.0);
}

fn ideogram(p: vec2f, seed: vec3f, aa: f32) -> f32 {
  let bar = min(box(p,vec2f(0.025,0.003)),box(p-vec2f(0,0.025),vec2f(0.021,0.003)));
  let spine = box(p-vec2f(0.012*sign(seed.x-0.5),0),vec2f(0.003,0.032));
  let slash = segment(p,vec2f(-0.025,-0.028),vec2f(0.008,0.024))-0.003;
  let foot = segment(p,vec2f(-0.019,-0.024),vec2f(0.02,-0.02))-0.003;
  let enclosure = abs(box(p-vec2f(0,-0.012),vec2f(0.019,0.011)))-0.0023;
  let a = select(bar,min(bar,slash),seed.y>0.45);
  let b = select(enclosure,foot,seed.z>0.5);
  return fill(min(min(a,b),spine),aa);
}
`)

export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.33)
    this.name = knotData.id
    this.colorNode = vec3(0.002, 0.002, 0.006)
    this.metalness = 0.74
    this.roughness = 0.32
    this.emissiveNode = metropolis().rgb
    this.clearcoat = 0.51
    this.clearcoatRoughness = 0.093
  }
}
