import type {Node, Texture} from 'three/webgpu'

import {normalLocal, positionGeometry, positionView, time, wgsl, wgslFn} from 'three/tsl'

import {fields} from '../../candidates/gpt_astra/lib/relief/fields.ts'
import {ReliefMaterial} from '../../candidates/gpt_astra/lib/relief/ReliefMaterial.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import knotData from './data.ts'

// The slowly convecting crust and the faster currents visible below it
// share this coarse coordinate system. No UVs, even at the ends of the knot.
const magma = wgsl(/* wgsl */`
fn advection(p: vec3f, t: f32) -> vec3f {
  var q = p*5.6+vec3f(2.4,-0.064*t,1.3);
  q += 0.39*sin(q.yzx*1.52+0.14*t) + 0.21*sin(q.zxy*2.08-0.18*t);
  return q;
}
fn thermal(q: vec3f) -> f32 {
  return 0.71*cloud(q) + 0.21*cloud(2.19*q.zxy+4.2) + 0.08*cloud(5.3*q.yzx+1.6);
}
fn heave(p: vec3f, t: f32) -> f32 {
  let q = advection(p,t);
  return 0.013*(0.5-smoothstep(0.35,0.65,thermal(q)))+0.005*sin(q.x+q.z+0.46*t);
}
`, [fields])
const raft = wgslFn(/* wgsl */`
fn raft(p: vec3f, t: f32) -> f32 { return heave(p,t); }
`, [magma])
const furnace = wgslFn(/* wgsl */`
fn furnace(p: vec3f, normal: vec3f, eye: vec3f, dist: f32, t: f32) -> mat4x4f {
  let n = normalize(normal);
  let facing = max(0.0,dot(n,eye));
  let near = 1.0-smoothstep(1.05,3.8,dist);
  let px = length(fwidth(p));
  let q = advection(p,t);
  let top = thermal(q);

  // Intersect a relief field below the skin. Use the last two samples to
  // interpolate the crossing rather than showing stair steps on the walls.
  let ray = (eye-facing*n)*(0.011+0.008*near)/max(0.38,facing);
  var depth = 0.0;
  var last = smoothstep(0.454,0.603,top);
  for (var i = 1; i <= 12; i++) {
    if (last <= 0.0) { break; }
    let h = f32(i)/12.0;
    let error = smoothstep(0.454,0.603,thermal(advection(p-h*ray,t)))-h;
    if (error <= 0.0) {
      depth += last/max(0.00001,last-error)/12.0;
      break;
    }
    depth = h;
    last = error;
  }
  let hit = p-depth*ray;
  let u = advection(hit,t);
  let grit = cloud(hit*133.0)+0.4*cloud(hit*331.0);
  let erosion = cloud(u*9.3)+0.32*grit;
  let hard = fractures(hit*13.0+0.26*sin(u.yzx*3.1)+0.071*erosion);
  let shale = fractures(hit*36.0+0.7*sin(u.zxy*2.3)+0.15*grit);
  let fault = line(hard.x,0.021+0.019*depth,px*9.0);
  let vein = line(shale.x,0.014,px*26.0)*(1.0-smoothstep(0.002,0.009,px));
  let hot = thermal(u) + (erosion-0.69)*0.097 + (hard.y-0.5)*0.052;
  let pool = smoothstep(0.504,0.632,hot);
  let cracks = smoothstep(0.23,0.49,hot)*(fault*0.69+vein*0.45);

  // Fold a ribbon of incandescent fluid back on itself. Successively finer
  // eddies are sheared by the preceding one instead of sliding as a texture.
  var r = (hit-ray*(0.48+0.36*depth))*12.0-vec3f(0,0.44*t,0);
  r += 0.85*sin(r.zxy*1.7 + 0.57*t) + 0.52*sin(r.yzx-0.38*t);
  r += 0.32*sin(r.zxy*3.6+0.34*t);
  let flow = cloud(r)*0.65+0.35*cloud(r*2.7);
  let curl = pulse(22.0*flow+1.6*sin(r.z*3.5));
  let fire = 0.27+0.65*flow+0.20*curl+0.092*depth-0.15*shale.y*erosion;
  let sparks = smoothstep(0.79,0.98,cloud(hit*108.0-vec3f(0,1.6*t,0)))*near;
  let ember = saturate(pool*fire+cracks+sparks*0.52);
  let glow = vec3f(3.94,0.041,0.001)*pow(ember,2.4) + vec3f(3.22,0.81,0.003)*pow(ember,5.4)
           + vec3f(1.35,1.24,0.21)*pow(ember,17.0);
  let halo = vec3f(0.29,0.009,0.001)*(0.42*bell(hard.x*15.0)+smoothstep(0.425,0.615,top));
  let pores = smoothstep(0.89,1.17,grit);
  let lump = smoothstep(0.005,0.20,hard.x)*(0.51+0.48*hard.y);
  let obsidian = vec3f(0.027,0.03,0.045)*lump*(0.45+erosion)*(1.0-0.9*pores);
  let height = heave(p,t) - 0.004*pool + (1.0-pool)*(0.003*lump+0.0015*erosion-0.0008*vein-0.0009*pores);
  let light = (glow+halo)*(0.69+0.39*facing);
  return finish(obsidian,0.34,light,0.48+0.40*pores-0.29*pool,height,0.17*(1.0-erosion*0.55),0.31);
}

// F2 − F1 for the fissure and an independent per-raft albedo.
fn fractures(p: vec3f) -> vec2f {
  let i = floor(p);
  var nearest = 5.0;
  var second = 5.0;
  var color = 0.0;
  for (var z = -1; z <= 1; z++) {
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let cell = i+vec3f(f32(x),f32(y),f32(z));
        let jitter = vec3f(dice(cell),dice(cell+21.0),dice(cell-37.0));
        let d = cell+0.17+0.66*jitter-p;
        let d2 = dot(d,d);
        color = select(color,jitter.y,d2<nearest);
        second = min(second,max(d2,nearest));
        nearest = min(d2,nearest);
      }
    }
  }
  return vec2f(sqrt(second)-sqrt(nearest),color);
}`, [magma])

export default class extends ReliefMaterial {
  constructor(environment: Texture) {
    super(environment, 0.65)
    this.name = knotData.id
    this.segments = {
      along: 256,
      around: 64,
    }
    this.positionNode = positionGeometry.add(normalLocal.mul(raft(positionGeometry, time) as Node<'float'>))
    this.applyFinish(furnace(positionGeometry, normalLocal, viewerFrame().view, positionView.length(), time))
  }
}
