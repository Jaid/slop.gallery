import type {Texture} from 'three/webgpu'

import {vec3} from 'three/tsl'

import {knotCanvas} from '../../candidates/gpt_astra/lib/knotCanvas.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import knotData from './data.ts'

const movement = knotCanvas(/* wgsl */ `
fn mechanism(chart: vec2f, v: vec3f, t: f32, close: f32, pos: vec3f) -> vec4f {
  let q = chart*vec2f(32,4)+vec2f(0.0,0.5);
  let aa = footprint(q);
  let ray = under(v);
  let base = q-0.37*ray;
  let p = fract(base)-0.5;
  let r = length(p);
  let angle = polar(p);
  let blue = vec3f(0.059,0.133,0.215);
  let gold = vec3f(0.95,0.485,0.103);
  let nickel = vec3f(0.71,0.78,0.87);
  let screw = vec3f(0.012,0.022,0.04);
  // Blued plates over a slowly tightening spiral spring.
  let spring = stroke(fract(r*22.0-angle-0.18*t)-0.5,0.21,aa*22.0)*resolve(aa*17.0);
  let reflection = gleam(p,v,0.47);
  var col = blue*(0.087+0.74*reflection*spring)*fill(r-0.486,aa)+0.006;
  // The brass pinion sits below the gap where four wheels meet.
  let inside = q-ray*0.266;
  let pinion = fract(inside+0.5)-0.5;
  let small = cog(pinion,-0.23*t,16.0,0.32,v,aa/0.61,0.64*nickel);
  col = mix(col,small.rgb*0.59,small.a);
  col = mix(col,gold*(0.16+gleam(pinion,v,0.0)),fill(length(pinion)-0.068,aa));

  // Along the pitch line the signs alternate and exactly half a tooth is added.
  // Include the second-nearest center so the tips can cross the Voronoi boundary.
  let plane = q-ray*0.145;
  let cell = floor(plane);
  let center = fract(plane)-0.5;
  let neighbor = select(vec2f(0,sign(center.y)),vec2f(sign(center.x),0),abs(center.x)>abs(center.y));
  let stepTime = floor(t)+smoothstep(0.03,0.19,fract(t));
  let phase = (0.44*t+0.56*stepTime)/28.0;
  let facing = cos(3.14159265*(cell.x+cell.y));
  let spin = facing*(phase-0.25/28.0)+0.25/28.0;
  let bronze = mix(vec3f(0.77,0.265,0.09),gold,0.5+0.5*facing);
  let main = cog(center,spin,28.0,0.50,v,aa,bronze);
  let other = cog(center-neighbor,0.5/28.0-spin,28.0,0.50,v,aa,mix(gold,vec3f(0.77,0.265,0.09),0.5+0.5*facing));
  col *= 1.0-0.71*smoothstep(0.27,0.46,length(center));
  col = mix(col,other.rgb,other.a);
  col = mix(col,main.rgb,main.a);

  // Fixed figure-eight bridges, countersunk rubies and engraved minute tracks.
  let mounting = q-ray*0.063;
  let socket = fract(mounting)-0.5;
  let sr = length(socket);
  let pin = floor(mounting);
  let rand = rand3(wrap(pin,vec2f(32,4)));
  let parity = cos(3.14159265*(pin.x+pin.y));
  let span = abs(socket.y)-0.044-0.092*sq(2.0*socket.x);
  let bridge = min(sr-0.152, max(span,-socket.x*parity));
  col *= 0.31+0.69*smoothstep(0.0,0.09,bridge);
  let rim = stroke(bridge+0.014,0.006,aa);
  let polish = gleam(socket,v,0.0);
  let bar = mix(blue*(0.54+0.35*polish),gold*(0.68+0.45*polish),rim);
  col = mix(col,bar,fill(bridge,aa));
  col = mix(col,gold*(0.47+polish),fill(sr-0.107,aa));
  col = mix(col,screw,fill(sr-0.081,aa));
  if (rand.y<0.44) {
    let slot = turn(socket,rand.x*tau);
    let cap = nickel*(0.28+0.57*polish)*(1.0-0.95*fill(abs(slot.y)-0.012,aa));
    col = mix(col,cap,fill(sr-0.071,aa));
  } else {
    let gem = socket-0.018*v.xy;
    let point = exp(-sq(length(gem-vec2f(0.014,0.025))*71.0));
    let jewel = vec3f(1.0,0.003,0.021)*(0.16+0.9*exp(-sq((length(gem)-0.049)*59.0)))+point*1.8;
    col = mix(col,jewel,fill(sr-0.071,aa));
  }
  let dial = q-ray*0.032;
  let index = floor(dial);
  if (fract((index.x+2.0*index.y)*0.25)==0.0) {
    let d = fract(dial)-0.5;
    let dr = length(d);
    let shine = gleam(d,v,0.014);
    let bezel = gold*(0.46+shine)*(1.0-0.74*stroke(dr-0.394,0.006,aa));
    col = mix(col,bezel,fill(dr-0.42,aa));
    let dialAngle = polar(d);
    let theta = fract(dialAngle*12.0+0.5)-0.5;
    let minutes = abs(fract(60.0*dialAngle+0.5)-0.5)*tau*dr/60.0;
    let ticks = max(minutes-0.003,abs(dr-0.328)-0.016);
    let roman = max(abs(theta)*dr*tau/12.0-0.011,abs(dr-0.29)-0.033);
    let marks = max(stroke(dr-0.344,0.003,aa),fill(min(ticks,roman),aa));
    let porcelain = vec3f(0.84,0.721,0.504)*(0.73+0.38*v.z)*(1.0-0.42*smoothstep(0.28,0.37,dr));
    var face = mix(porcelain,screw,marks);
    face = mix(face,gold*0.39,stroke(dr-0.219,0.003,aa));
    // A moon-phase aperture emerges from under the enamel as the visitor approaches.
    let sky = d-vec2f(0.0,-0.133);
    let moon = length(sky)-0.055;
    let lunation = 0.076*sin(0.23*t+index.x*1.963495);
    let crescent = max(moon,length(sky-vec2f(lunation,0.014))*-1.0+0.055);
    let night = mix(screw,gold*(0.8+0.55*shine),fill(crescent,aa));
    let inset = mix(night,blue,stroke(moon-0.007,0.006,aa));
    face = mix(face,inset,smoothstep(0.18,0.85,close)*fill(moon-0.013,aa));
    let localTime = 0.15625*index.x+0.5*index.y;
    let hour = turn(d,localTime*tau+0.45);
    let minute = turn(d,-2.16+localTime*2.0*tau+t*tau/3600.0);
    let second = turn(d,(stepTime+localTime*60.0)*tau/60.0);
    let hands = min(segment(hour,vec2f(0,-0.04),vec2f(0,0.16))-0.021,
                    segment(minute,vec2f(0,-0.05),vec2f(0,0.254))-0.012);
    face = mix(face,screw,fill(hands,aa));
    let needle = segment(second,vec2f(0,-0.092),vec2f(0,0.321))-0.005;
    face = mix(face,vec3f(0.73,0.01,0.006),fill(needle,aa));
    face = mix(face,gold*(0.5+shine),fill(dr-0.031,aa));
    col = mix(col,face,fill(dr-0.367,aa));
  }
  return vec4f(col*(0.64+0.36*v.z)*(0.83+0.21*close),1.0);
}

// Two strip lights reflected by a radially brushed finish.
fn gleam(p: vec2f, v: vec3f, offset: f32) -> f32 {
  let a = tau*polar(p)+offset;
  let s = dot(vec2f(cos(a),sin(a)), v.xy+vec2f(-0.49,0.76));
  return 0.22+1.6*exp(-sq(3.1*s))+0.9*exp(-sq(7.5*(s-0.71)));
}
fn cog(at: vec2f, spin: f32, count: f32, radius: f32, v: vec3f, aa: f32, metal: vec3f) -> vec4f {
  let p = 0.5*at/radius;
  let r = length(p);
  let a = (polar(p)-spin);
  let tooth = abs(fract(a*count+0.5)-0.5);
  let teeth = r-0.5-0.027*clamp((0.25-tooth)*8.0,-1.0,1.0);
  let ring = max(teeth,0.406-r);
  let sector = (fract(6.0*a+0.5)-0.5)*tau/6.0;
  let arm = abs(r*sin(sector))-0.021-0.014*sq((r-0.23)*6.0);
  let frame = min(min(ring,r-0.148),max(r-0.438,arm));
  let part = max(frame,0.085-r);
  let shine = gleam(p,v,0.02*sin(445.0*r)*resolve(aa*76.0));
  let bevel = stroke(part+0.009,0.006,aa);
  let channel = stroke(r-0.45,0.006,aa)+stroke(r-0.418,0.004,aa);
  let satin = 0.93+0.07*cos(890.0*r)*resolve(aa*140.0);
  let face = (0.37+0.76*shine)*satin*(1.0-0.81*min(1.0,channel));
  let bright = metal*face+sqrt(metal)*(0.24+0.85*shine)*bevel;
  return vec4f(bright,fill(part,aa));
}
`)

export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.5)
    this.name = knotData.id
    this.colorNode = vec3(0.004, 0.004, 0.006)
    this.emissiveNode = movement().rgb
    this.specularIntensity = 0.16
    this.clearcoat = 0.72
    this.clearcoatRoughness = 0.047
  }
}
