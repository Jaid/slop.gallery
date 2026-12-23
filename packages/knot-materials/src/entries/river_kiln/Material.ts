import type {Node, Texture} from 'three/webgpu'

import {mix, time, uv, vec3, wgsl, wgslFn} from 'three/tsl'

import {brushTools, surfaceLayers, surfaceView, tubeExtent} from '../../candidates/gpt_astra/lib/surfaceTools.ts'
import {tubeCells} from '../../candidates/gpt_astra/lib/tubeMetric.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {proceduralNormal} from '../../lib/proceduralNormal.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import knotData from './data.ts'

const koi = wgsl(`
// A fan of tapering brush strokes, shared by the paired fins and the forked tail.
fn fan(base: vec4f, d: f32, along: f32, spoke: f32, aa: f32, vermilion: vec3f) -> vec4f {
  let ray = fract(spoke * 10.) - .5;
  let visible = 1. - smoothstep(.015,.057,aa);
  let silk = (1. - smoothstep(.01,.17,abs(ray))) * visible;
  let outside = line(d,.017,aa);
  let pink = mix(vermilion,vec3f(1.,.72,.47),smoothstep(.2,1.14,along));
  let paint = mix(pink,vec3f(.9,.155,.018),silk*.83 + .13*cos(31.*spoke));
  let ink = mix(paint,vec3f(.063,.008,.002),outside);
  return mix(base,vec4f(ink,.55*outside + .24*silk),.94*fill(d-.012,aa));
}

// The snout points left. A wave travels down the spine, gaining amplitude toward the tail.
fn carp(under: vec4f, point: vec2f, id: f32, t: f32, aa: f32, near: f32) -> vec4f {
  let x = point.x;
  let beat = t*(2.43 + .64*id) + 37.*id;
  let bend = sin(beat - 2.45*x) * (.043 + .31*smoothstep(-.45,2.1,x));
  let p = vec2f(x,point.y - bend);
  let y = abs(p.y);
  let mottling = grain(p*3.+id*31.) + .42*grain(p*6.4-id*14.) + .21*grain(p*14.+id);
  let edge = (grain(p*32.)-.5)*.021 + (mottling-.82)*.025;
  let paper = vec3f(.98,.89,.73);
  let soot = vec3f(.006,.009,.021);
  let cinnabar = mix(vec3f(.64,.003,.001),vec3f(1.,.049,.002),.46+.47*sin(id*55.));
  var result = under;

  // Broken gold bows of the wake.
  let bow = length(vec2f(.77*(x+1.12),p.y));
  let rings = line(bow-.825,.012,aa) + line(bow-.91,.018,aa);
  let wake = rings * smoothstep(.0,.54,-1.16-x) * (.4+.6*near);
  result = mix(result, vec4f(1.,.89,.59,.79),wake);

  let tail = clamp((x-.65)/1.62,0.,1.);
  let spread = .111 + .49*smoothstep(0.,.94,tail);
  let tip = y/spread;
  let fork = .6+.35*tip+.028*sin(21.*tip+id*18.);
  let tailD = max(.66-x,max(y-spread,(x-.65)-1.62*fork)) + edge;
  result = fan(result,tailD,tail,tip,aa,cinnabar);

  // Pectoral fins hinge with each stroke. Pelvic fins sit behind them.
  for (var i = 0; i<2; i++) {
    let small = i==1;
    let v = (vec2f(x,y)-select(vec2f(-1.04,.42),vec2f(.07,.215),small))*select(1.,1.73,small);
    let hinge = .67 + .13*cos(beat + sign(p.y)*.65);
    let u = (v.x+hinge*v.y)*.83;
    let span = .035+.204*smoothstep(-.06,.53,u);
    let rib = (v.y - .41*u - .083*sin(u*3.47))/span;
    let finD = max(max(-u,u-.81+.19*rib*rib-.03*cos(rib*14.)),(abs(rib)-1.)*span);
    result = fan(result,finD+edge,u,rib*.5,aa,cinnabar);
  }
  let feeler = line(y-.31-.12*sin(10.*(x+1.89)),.014,aa) * fill(abs(x+1.71)-.245,aa);
  result = mix(result,vec4f(.41,.026,.004,.63),feeler);

  // Join a blunt forehead to the long, tapering peduncle.
  let forehead = .557*sqrt(max(0.,1.-pow(max(0.,(-1.065-x)/.82),2.)));
  let width = forehead*(1.-.84*smoothstep(-1.065,1.04,x));
  let d = max(max(-1.885-x,x-.96),y-width) + edge;
  let rim = line(d+.016,.024,aa);
  let side = y/max(.035,width);
  let gill = x + 1.08 + .68*y*y;
  let cap = length(p - vec2f(-1.437,0.)) - .315;
  // Kohaku and tricolor markings from ragged, bleeding washes of ink.
  let red = max(fill(cap+.1*(mottling-.8),aa), smoothstep(.676,.785,mottling+.11*sin(x*6.+id*34.)));
  let black = smoothstep(.76,.87,grain(p*3.6+id*57.) + .36*grain(9.*p)) * smoothstep(.24,.51,id)*smoothstep(-1.46,-.82,x);
  var pigment = mix(paper, cinnabar*(.75+.55*mottling),red);
  pigment = mix(pigment,soot,black);
  pigment = mix(pigment,paper,.46*smoothstep(.57,1.04,side));

  // Interlocked scalloped strokes follow the taper. Lift a few with gold leaf.
  let a = vec2f((x+.08*side*side)*9., p.y*7.9/(.69+.59*width));
  let v = fract(a.y)-.5;
  let u = a.x - .5*floor(a.y);
  let curl = fract(u + v*v + .5)-.5;
  let scales = line(curl,.064,aa*10.) * smoothstep(.0,.30,gill) * (1.-smoothstep(.034,.079,aa));
  let leaf = seed2(vec2f(floor(u+.5+v*v),floor(a.y)) + id);
  pigment *= 1.-.28*scales;
  let operculum = line(gill,.016,aa) + .47*line(gill+.055,.009,aa);
  let dorsal = line(p.y-.038*sin(x*8.+beat),.037,aa)*fill(abs(x+.235)-.61,aa);
  let mouth = line(x+1.79+.65*y*y,.018,aa)*fill(y-.183,aa);
  let pen = clamp(.75*operculum + .91*rim + .8*mouth + .68*dorsal,0.,1.);
  pigment = mix(pigment,vec3f(.103,.008,.004),pen);
  let eyespot = vec2f(x+1.513,y-.372);
  let eye = length(eyespot);
  pigment = mix(pigment,soot,fill(eye-.094,aa));
  pigment = mix(pigment,paper,fill(length(eyespot+.019)-.017,aa));
  let gold = max(line(eye-.068,.013,aa), max(.35*pen,scales*smoothstep(.58,.87,leaf)));
  return mix(result,vec4f(pigment,gold),fill(d-.007,aa));
}

fn school(under: vec4f, uv: vec2f, t: f32, px: f32, near: f32) -> vec4f {
  // Three staggered helices. A whole turn advances one complete row in y.
  let lane = (uv.y-uv.x)*3. + .14*sin(uv.x*37.699112 + .41*t) + 1.66;
  let row = floor(lane+.5);
  let stream = uv.x * 10. + t*.119 + fract(row/3.) + .39;
  let n = floor(stream+.5);
  let cell = vec2f(n,row);
  let id = seed2(cell - floor(cell/vec2f(10,3))*vec2f(10,3));
  let p = (fract(vec2f(stream,lane)+.5)-.5)*(${tubeExtent}*vec2f(1.,10./3.)) + vec2f(1.38*(id-.5),.11*sin(id*38.));
  let size = .84 + .22*seed2(vec2f(7,id*18.));
  if (abs(p.x)>2.57) { return under; }
  return carp(under,p/size,id,t,px*10./size,near);
}
`)
const porcelain = wgsl(`
// Imbricated waves: draw the leading row of arcs that reaches this height.
fn seigaiha(uv: vec2f, px: f32) -> f32 {
  let q = uv * vec2f(52.,12.);
  let odd = fract(.5*floor(q.y));
  let p = vec2f(fract(q.x+odd)-.5,.5*fract(q.y));
  let r = length(p);
  let next = length(vec2f(.5-abs(p.x),p.y-.5));
  let d = select(r,next,next < .5);
  let ink = line(fract(d*10.+.5)-.5,.084,px*67.);
  return ink * (1.-smoothstep(.003,.011,px));
}

// Drops spread out in pairs when the viewer leans over the glaze.
fn ripples(uv: vec2f, t: f32, px: f32, proximity: f32) -> f32 {
  let period = vec2f(24,3);
  let cell = floor(uv*period);
  let id = seed2(cell-period*floor(cell/period));
  let age = fract(.38*t + 7.*id);
  let center = .5 + .11*vec2f(cos(71.*id),sin(84.*id));
  let d = length(fract(uv*period)-center) - .34*sqrt(age);
  let rings = line(d,.006,px*3.6) + .57*line(d+.036,.004,px*3.6);
  let fade = smoothstep(.0,.11,age) * (1.-smoothstep(.33,1.,age));
  return rings*fade*smoothstep(.35,.68,id)*proximity;
}

fn current(uv: vec2f, t: f32, px: f32) -> vec4f {
  let angle = uv * 6.2831853;
  let sea = vec3f(.001,.006,.058);
  let blue = vec3f(.002,.048,.29);
  let bone = vec3f(.815,.829,.764);
  let pool = wash(uv*vec2f(54,6),vec2f(54,6));
  let marks = wash(uv*vec2f(232,27),vec2f(232,27));
  let pulp = wash(uv*vec2f(1400,160),vec2f(1400,160));
  let tide = angle.y*3. + angle.x*2. + sin(7.*angle.x+t*.28+angle.y)*1.62 + 1.05*sin(angle.x*13.-angle.y*2.-t*.29);
  let flow = tide + .7*pool + .13*marks;
  let curl = sin(flow) + .078 + .92*(pool-.5) + .12*(marks-.5) + .07*(pulp-.5);
  let glaze = smoothstep(-.32,.37,curl);
  let bleed = .48*pool+.25*marks+.27*pulp;
  let halo = smoothstep(-.14,.28,curl);
  let indigo = mix(sea,blue,clamp(.24+curl*.52+bleed-.5,0.,1.));
  var dye = mix(bone,mix(indigo,sea,halo*.23),glaze);
  let arcs = seigaiha(uv,px);
  let lines = arcs * smoothstep(.36,.79,pool) * glaze;
  dye = mix(dye,vec3f(.37,.69,.97),lines*.84);
  dye = mix(dye,blue,arcs*(1.-glaze)*.72*(1.-smoothstep(.21,.56,pool)));
  // White reserves where a split brush has skipped over the biscuit.
  let strand = fract(flow*(10./6.2831853)+.5)-.5;
  let skip = line(strand,.073,px*52.) * smoothstep(.14,.62,marks)*glaze;
  let hair = line(curl-.15,.025,px*32.) + line(curl+.09,.018,px*32.);
  dye = mix(dye,bone,clamp(.68*skip+.86*hair,0.,1.));
  dye *= .83 + .31*bleed;
  let gold = line(curl+.31,.042,px*32.) * smoothstep(.26,.65,pool);
  return vec4f(dye,gold);
}

// Distance from a warped point to the bisector of its two closest ceramic shards.
fn fracture(uv: vec2f, period: vec2f) -> f32 {
  let q = uv*period;
  let base = floor(q);
  var first = vec2f(4.);
  var second = vec2f(4.);
  for (var y=-1; y<=1; y++) {
    for (var x=-1; x<=1; x++) {
      let b = vec2f(f32(x),f32(y));
      let cell = base+b - floor((base+b)/period)*period;
      let delta = b + .2 + .6*vec2f(seed2(cell),seed2(cell+37.)) - fract(q);
      if (dot(delta,delta)<dot(first,first)) {
        second = first;
        first = delta;
      } else if (dot(delta,delta)<dot(second,second)) {
        second = delta;
      }
    }
  }
  return .5 * (dot(second,second) - dot(first,first)) / max(length(second-first),.01);
}

fn lacquer(uv: vec2f, px: f32, near: f32) -> vec3f {
  let chips = wash(uv*vec2f(1300,150),vec2f(1300,150));
  let slurry = wash(uv*vec2f(228,26),vec2f(228,26));
  let drift = wash(uv*vec2f(61,7),vec2f(61,7));
  let depth = wash(uv*vec2f(18,2),vec2f(18,2));
  let warp = (drift-.5)*.032 + (slurry-.5)*.010 + (chips-.5)*.0021;
  let path = uv + warp * vec2f(.14,-1.16);
  let fault = fracture(path,vec2f(18,2));
  let radius = .006 + .018*slurry*slurry;
  let repair = line(fault,radius,px*3.) * smoothstep(.17,.55,depth);
  let flecks = smoothstep(.71,.93,chips) * smoothstep(.32,.66,slurry) * (1.-smoothstep(.0,.091,fault));
  let craze = line(fracture(path, vec2f(151,17)),.009,px*25.) * near;
  let raised = (1.-smoothstep(.001,.023,fault))*smoothstep(.17,.55,depth);
  return vec3f(max(repair,flecks),.19*craze,.0013*raised+.00024*chips*near);
}
`)
const paint = wgslFn<[Node, Node, Node, Node]>(`
fn river(uv: vec2f, t: f32, view: vec2f, near: f32) -> mat3x3f {
  let extent = ${tubeExtent};
  let px = max(.00001,.48*length(fwidth(uv*extent)));
  // The fish are painted between a deep cobalt wash and the repaired glass surface.
  let dive = view / extent;
  let water = current(uv-.034*dive,t,px);
  let paint = school(water,uv-.012*dive,t,px,near);
  let seam = lacquer(uv,px,near);
  let drop = ripples(uv,t,px,smoothstep(.48,.97,near));
  let gold = max(paint.w,max(seam.x,drop));
  let pigment = paint.rgb * (1.-seam.y);
  return mat3x3f(pigment,vec3f(gold,seam.z,drop),vec3f(seam.x));
}`, [brushTools, koi, porcelain])

export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.82)
    this.name = knotData.id
    const coord = tubeCells(uv(), 1, 1)
    const {grazing, intimate, distance} = viewerFrame()
    const near = distance.smoothstep(0.85, 3.8).oneMinus()
    const view = surfaceView()
    const {pigment, finish, accents} = surfaceLayers(paint(coord, time, view, near))
    const gold = finish.x
    const leaf = mix(vec3(0.94, 0.44, 0.066), vec3(1, 0.81, 0.39), grazing)
    this.colorNode = mix(pigment, leaf, gold)
    this.metalnessNode = gold.mul(0.96)
    this.roughnessNode = gold.mul(-0.17).add(0.36)
    this.normalNode = proceduralNormal(finish.y, 0.64)
    this.clearcoat = 0.51
    this.clearcoatRoughness = 0.128
    this.clearcoatNormalNode = proceduralNormal(finish.y, 0.19)
    this.ior = 1.36
    const seam = accents.x
    const gleam = coord.x.mul(12 * Math.PI).add(coord.y.mul(2 * Math.PI)).sub(time.mul(1.43)).add(view.y.mul(1.7)).cos().clamp().pow(10)
    this.emissiveNode = leaf.mul(gold.mul(intimate.mul(0.12).add(grazing.mul(0.23)).add(0.048)).add(finish.z.mul(0.54)).add(seam.mul(gleam).mul(0.93)))
  }
}
