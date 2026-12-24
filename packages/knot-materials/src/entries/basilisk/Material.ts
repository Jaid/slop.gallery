import type {Node, Texture} from 'three/webgpu'

import {normalLocal, positionGeometry, time, uv, wgsl, wgslFn} from 'three/tsl'

import {brushTools, surfaceLayers, surfaceView, tubeExtent} from '../../candidates/gpt_astra/lib/surfaceTools.ts'
import {tubeCells} from '../../candidates/gpt_astra/lib/tubeMetric.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {proceduralNormal} from '../../lib/proceduralNormal.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import knotData from './data.ts'

/** Five different bearings per lobe keep the eyes off the same sight line. Distances here are in object units. */
const anatomy = wgsl(`
fn orbit(uv: vec2f) -> vec3f {
  let longitude = uv.x * 15. + .22*cos(6.2831853*uv.x);
  let i = floor(longitude + .5) % 15.;
  let bearing = array<f32,15>(
    .46, .665, .975, .24, .81,
    .35, .72, .606, .172, .875,
    .52, .69, .082, .32, .755
  )[u32(i)];
  let offset = fract(vec2f(longitude, uv.y - bearing) + .5) - .5;
  return vec3f(offset * (${tubeExtent}/vec2f(15,1)), i);
}

fn muscle(uv: vec2f, socket: vec2f, t: f32) -> f32 {
  let breath = sin(uv.x * 18.849556 - t * 1.65);
  let r = length(socket / vec2f(.175,.133));
  let dome = max(0., 1. - .76 * r*r);
  let brow = exp(-48. * (r - .83) * (r - .83));
  return .0035 * breath + (.027 * dome*dome + .009 * brow) * (1. - smoothstep(1.,1.24,r));
}
`)
const skin = wgsl(`
// Opposing scallops meet at a point exactly half a pitch from the keel.
fn scallop(y: f32) -> f32 {
  let d = 2. * abs(y);
  return (.285 + .215 * d) * d;
}

// Find the uppermost lamella. Its exposed length goes to zero at either side.
fn lamella(p: vec2f) -> vec3f {
  var column = floor(p.x * 2.);
  var y = fract(p.y - .5*column + .5) - .5;
  if (fract(p.x * 2.) * .5 > .5 - scallop(y)) {
    column += 1.;
    y = fract(p.y - .5*column + .5) - .5;
  }
  let x = p.x - column * .5;
  let row = floor(p.y - .5*column + .5) + .5*column;
  let id = vec2f(column,row);
  let period = vec2f(144,11);
  return vec3f(x,y,seed2(id - period * floor(id / period)));
}

// Columns of the result: pigment, (height, metal content, roughness) and scattered light.
fn carapace(uv: vec2f, socket: vec2f, t: f32, view: vec2f, near: f32, px: f32) -> mat3x3f {
  let arc = 6.2831853 * uv;
  let r = length(socket / vec2f(.19,.125));
  let contour = exp(-2. * (r-.84)*(r-.84)) * (1. - smoothstep(.96,1.23,r));
  // Plate rows part and curl around the orbits.
  let ripple = sin(arc.x * 9. - t * 1.65 + 1.3*sin(arc.y));
  let q = uv * vec2f(72,11) - socket * vec2f(1.3,3.8)*contour + vec2f(.09*sin(arc.y*3.),.14*sin(arc.x*6.)+.04*ripple);
  let s = lamella(q);
  let y = abs(s.y);
  let tip = .5 - scallop(y) - s.x;
  let root = s.x + scallop(.5 - y);
  let edge = min(root,tip);
  let aa = clamp(px * 15.,.001,.16);
  let join = smoothstep(.002,.047+aa,edge);
  let exposure = smoothstep(-.01,.26,root);
  let lip = line(tip-.048,.014,aa) * exposure;
  let ridge = exp(-16.*y) * smoothstep(-.28,.21,s.x);
  let veins = cos(103.*(s.x + .42*y+.62*y*y) + 1.6*sin(s.y*27.) + 31.*s.z) * (1.-smoothstep(.007,.03,aa));
  let stipple = wash(q*vec2f(36,26),vec2f(2592,286)) - .5;
  let micro = (1.-smoothstep(.01,.05,aa)) * near;
  let relief = (.007 + .004*s.x - .012*y*y + .004*ridge + .00045*veins + .0007*stipple*micro)
      * smoothstep(0.,.21,root) * smoothstep(0.,.078,tip);

  // Structural color: tilted barbs sweep from petrol blue through malachite to citron.
  let wave = cos(arc.x * 6. + arc.y*2. + sin(arc.x*3.) - t*.77);
  let fire = pow(.5+.5*wave, 5.) * (.36 + .64*near);
  let phase = .39 + .25*sin(arc.y*2. + .7*sin(arc.x*9.)) + .29*view.x + .25*view.y + .28*(s.z-.5) + .36*fire + .25*s.x;
  let jade = mix(vec3f(.009,.025,.089),vec3f(.009,.28,.27),smoothstep(.04,.66,phase));
  var enamel = mix(jade,vec3f(.27,.58,.13),smoothstep(.61,1.22,phase));
  let center = 6.2831853 * (q - s.xy) / vec2f(72,11);
  let band = cos(center.x*9. + 2.45*sin(center.y*2.));
  let gilt = smoothstep(.895,1.045,band+.15*(s.z-.5)) * smoothstep(.14,.66,s.z);
  let gold = vec3f(.78,.365,.071);
  enamel = mix(enamel,gold,gilt);
  let glint = lip + .58*ridge + .15*veins + .19*stipple*micro;
  var col = enamel * (.43 + .64*s.z + .68*glint) + gold * (.22+.54*fire)*lip;
  col *= (.19+.81*exposure) * (.17+.83*join);
  col += vec3f(.002,.003,.006);
  let rough = clamp(.295 + .12*stipple*micro - .125*glint + .33*(1.-join),.16,.74);
  let gleam = vec3f(.18,.93,.62) * fire * join * (.085*ridge + .24*lip);
  return mat3x3f(col, vec3f(relief,.38+.52*gilt,rough), gleam);
}
`)
const eye = wgsl(`
// Angular bundles lie on closed circles in the noise field; no polar discontinuity.
fn iris(p: vec2f, id: f32, t: f32, view: vec2f, near: f32, px: f32) -> vec3f {
  let twitch = sin(t*1.83 + id*5.) + .42*tanh(9.*sin(t*2.7+id));
  // Undo part of the change in tangent frame across the curved lens before tracking.
  let gaze = view * vec2f(.032,.026) + p*vec2f(.04,.185) + vec2f(.0035*twitch, .002*cos(t*1.46+id));
  let q = (p - gaze) / .084;
  let r = max(.001,length(q));
  let dir = q/r;
  let aa = px/.084;
  let dilation = .285 - .186*near + .018*twitch;
  let slit = abs(q.x) - dilation * (1.-pow(abs(q.y)/.83,1.66));
  let pupil = fill(slit,aa);
  let margin = line(slit-.042,.023,aa);
  let strands = grain(dir*10. + id + r*2.);
  let twist = dir + .045*strands + .017*sin(17.*r+id+dir.y*8.);
  let coarse = grain(twist*36.+r*3.);
  let fine = grain(twist*126.+r*7.);
  let fibers = .42*strands + .4*mix(coarse,.5,smoothstep(.011,.05,aa)) + .18*mix(fine,.5,smoothstep(.004,.016,aa));
  let limbus = smoothstep(.72,1.08,r + .26*(fibers-.5));
  let ring = line(r-.58-.15*strands,.023,aa) * smoothstep(.38,.72,coarse);
  let heat = clamp(fibers*1.97 - .57 - .48*q.y + .45*ring + .32*margin,0.,1.);
  let amber = mix(vec3f(.46,.036,.003),vec3f(1.7,.58,.019),smoothstep(.06,.68,heat));
  let flame = mix(amber,vec3f(3.1,2.1,.45),smoothstep(.58,1.,heat));
  let fray = line(slit-.21*strands-.11*coarse,.009,aa) * (1.-smoothstep(.007,.03,aa));
  let pigment = mix(flame,vec3f(.066,.008,.003),limbus) * (.16+1.28*fibers) * (1.-.52*fray);
  // A sharp double catchlight rolls over the pupil independently of the iris.
  let spot = p/.084 - view*vec2f(.64,.36) - vec2f(-.21,.23);
  let shine = fill(length(spot)-.082,aa) + .6*fill(length(spot - vec2f(.14,.07))-.037,aa);
  return mix(pigment,vec3f(.0015,.0009,.006),pupil) + shine*vec3f(3.2,3.8,4.6);
}

fn eyelids(skin: mat3x3f, socket: vec3f, t: f32, view: vec2f, near: f32, px: f32) -> mat3x3f {
  let p = socket.xy;
  let id = socket.z;
  let q = p / vec2f(.125,.078);
  let aa = px/.078;
  let clock = t/(5.2 + 1.65*sin(id*77.1)) + id*.389 + .19;
  let blink = smoothstep(.006,.042,abs(fract(clock+.5)-.5));
  let lid = (.93+.048*sin(t*1.6+id))*blink;
  let x = abs(q.x);
  let span = 1. - x*x*(.75+.25*x*x);
  let d = abs(q.y + .11*q.x - .10*x*x) - span;
  let seam = d + (1.-lid)*max(0.,span);
  let wet = fill(seam,aa);
  let sclera = iris(p,id,t,view,near,px) * (.12+.88*smoothstep(.0,.32,-seam));
  let crease = line(seam-.095,.062,aa);
  let rim = line(seam-.048,.014,aa);
  let fold = exp(-40.*(seam-.20)*(seam-.20));
  let lidSkin = 1. - smoothstep(.11,.52,d);
  let grainy = grain(q*26.);
  let wrinkles = sin(48.*seam + 1.6*grainy) * (1.-smoothstep(.022,.082,aa));
  let umber = vec3f(.052,.015,.007);
  let brass = vec3f(.98,.445,.062);
  let scales = mix(skin[0],skin[0]*.39+umber*(.64+.35*wrinkles),lidSkin);
  let kohl = mix(scales,vec3f(.007,.003,.006),line(seam,.16,aa));
  let trim = mix(kohl,brass,clamp(.65*crease*(.37+.63*grainy) + rim,0.,1.));
  let bevel = .007*fold + .002*crease + .0007*wrinkles;
  let relief = mix(skin[1].x, bevel + .36*skin[1].x, lidSkin);
  let finish = vec3f(relief, mix(skin[1].y,.79,crease),mix(skin[1].z,.21,crease));
  return mat3x3f(mix(trim,.56*sclera,wet), mix(finish,vec3f(0.,0.,.077),wet), mix(skin[2],.54*sclera,wet));
}
`)
const swell = wgslFn<[Node, Node]>(`
fn swell(uv: vec2f, t: f32) -> f32 {
  return muscle(uv, orbit(uv).xy, t);
}`, [anatomy])
const paint = wgslFn<[Node, Node, Node, Node]>(`
fn basilisk(uv: vec2f, t: f32, view: vec2f, near: f32) -> mat3x3f {
  let socket = orbit(uv);
  let px = max(.00001,.54*length(fwidth(uv*${tubeExtent})));
  let scales = carapace(uv,socket.xy,t,view,near,px);
  var surface = scales;
  if (abs(socket.x)<.20 && abs(socket.y)<.16) {
    surface = eyelids(scales,socket,t,view,near,px);
  }
  surface[1].x += muscle(uv,socket.xy,t);
  return surface;
}`, [brushTools, anatomy, skin, eye])

export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 1.02)
    this.name = knotData.id
    this.segments = {
      along: 256,
      around: 64,
    }
    const coord = tubeCells(uv(), 1, 1)
    this.positionNode = positionGeometry.add(normalLocal.mul(swell(coord, time) as Node<'float'>))
    const {distance} = viewerFrame()
    const near = distance.smoothstep(0.82, 3.8).oneMinus()
    const {pigment, finish, accents} = surfaceLayers(paint(coord, time, surfaceView(), near))
    const cornea = finish.z.smoothstep(0.08, 0.14).oneMinus()
    const normal = proceduralNormal(finish.x, 0.95)
    this.colorNode = pigment
    this.metalnessNode = finish.y
    this.roughnessNode = finish.z
    this.aoNode = finish.z.smoothstep(0.34, 0.62).mul(-0.87).add(1)
    this.normalNode = normal
    this.clearcoatNode = cornea.mul(0.56).add(0.21)
    this.clearcoatNormalNode = normal
    this.clearcoatRoughnessNode = cornea.mul(-0.135).add(0.2)
    this.emissiveNode = accents
  }
}
