import type {Texture} from 'three/webgpu'

import {normalLocal, positionGeometry, positionView, time, uv, wgslFn} from 'three/tsl'
import {DoubleSide} from 'three/webgpu'

import {fields} from '../../candidates/gpt_astra/lib/relief/fields.ts'
import {ReliefMaterial, tubeEye} from '../../candidates/gpt_astra/lib/relief/ReliefMaterial.ts'
import knotData from './data.ts'

// A second, smaller tube. The rotors actually pass behind the openings;
// the tighter helix seen through the windings lies deeper still.
const coil = wgslFn(/* wgsl */`
fn coil(uv: vec2f, eye: vec3f, dist: f32, t: f32) -> mat4x4f {
  let q = loom(uv)*vec2f(16,2);
  let px = max(0.0001, length(fwidth(q))*0.72);
  let near = 1.0-smoothstep(1.0,4.0,dist);
  let deep = q - eye.xy*vec2f(0.061,0.10)*(0.6+0.5*near);
  let wave = tau*(deep.x*2.0+deep.y*4.0)-t*3.6;
  let race = pow(pulse(deep.x*tau*0.25-4.2*t),8.0);
  let laser = pow(pulse(wave),6.0)*(1.0-smoothstep(0.02,0.14,px));
  let light = vec3f(0.004,0.88,1.9)*(0.25+laser*1.6+race*0.76);
  let core = light + vec3f(0.56,1.65,1.8)*sq(laser)*(1.0+race);

  let x = fract(q.x*20.0)-0.5;
  let winding = line(x,0.16,20.0*px);
  let rotor = abs(fract(4.0*q.y+0.125*q.x-0.18*t)-0.5);
  let belt = fill(rotor-0.11,4.0*px);
  let clampRing = fill(abs(fract(q.x*4.0)-0.5)-0.074,px*4.0);
  let gate = max(max(belt,clampRing),winding);
  let copper = vec3f(0.64,0.20,0.048);
  let dye = mix(vec3f(0.018,0.047,0.059),copper,winding*(1.0-belt));
  let dash = line(rotor,0.028,4.0*px)*line(fract(q.x*8.0)-0.5,0.34,px*8.0);
  let glow = core*(1.0-gate*0.96)+vec3f(0.42,2.4,4.0)*dash;
  let height = 0.0016*winding + 0.0025*max(belt,clampRing);
  return finish(dye,0.88,glow,0.24,height,0.24,0.14);
}`, [fields])
class Coil extends ReliefMaterial {
  constructor(environment: Texture) {
    super(environment, 0.78)
    this.name = 'Ion Shepherd – internal winding'
    this.positionNode = positionGeometry.sub(normalLocal.mul(0.042))
    this.applyFinish(coil(uv(), tubeEye(), positionView.length(), time))
  }
}
const fairing = wgslFn(/* wgsl */`
fn fairing(uv: vec2f, pos: vec3f, eye: vec3f, dist: f32, t: f32) -> mat4x4f {
  let q = loom(uv)*vec2f(16,2);
  let id = wrap(floor(q),vec2f(16,2));
  let phase = id.x*tau/16.0;
  let seed = hash2(id);
  let near = 1.0-smoothstep(1.0,3.8,dist);
  let px = max(0.0001,0.68*length(fwidth(q)));
  let p = fract(q)-0.5;
  let a = abs(p);
  let running = pow(pulse(phase*3.0-2.65*t),6.0);
  let width = 0.369 - 0.063*near - 0.029*running;

  // Chamfered clamshells ride on two unbroken stringers. Shutters retract
  // when approached, opening actual sight lines to the rotor mesh.
  // Sweep the stencil along a short tangent ray to expose the dark
  // thickness of the vents at oblique angles. The core itself is geometry.
  let parallax = eye.xy*0.018/max(0.33,eye.z);
  let trim = cut(p,width);
  let edge = trim.x;
  let inner = min(cut(p-parallax,width).x,cut(p-0.5*parallax,width).x);
  let rail = abs(a.y-0.378)-0.019;
  let grille = trim.y;
  let paint = trim.z;
  let plate = fill(paint,px);
  let hot = max(step(0.72,seed),fill(p.x+0.164,px));
  let white = vec3f(0.8,0.84,0.84);
  let orange = vec3f(0.99,0.11,0.002);
  let graphite = vec3f(0.009,0.011,0.016);
  let titanium = vec3f(0.19,0.225,0.256);
  let rim = line(edge+0.011,0.006,px);
  let skin = mix(white,orange,hot);
  var dye = mix(mix(graphite,titanium,rim),skin,plate);
  var metal = mix(0.84,0.22,plate);
  var h = 0.004*plate + 0.002*rim;

  // Engraved catches, quarter-turn screw slots and a second bevel inside the hatch.
  let mount = vec2f(a.x-0.213,a.y-0.293);
  let r = length(mount);
  let socket = fill(r-0.028,px);
  let bolt = fill(r-0.018,px);
  let slot = line(turn(mount,seed*7.0+p.y).y,0.0032,px);
  let fastener = mix(graphite,titanium,bolt*(1.0-slot));
  dye = mix(dye,fastener,socket);
  h += 0.002*bolt - 0.003*socket - 0.0007*slot*bolt;
  let seam = max(line(paint+0.012,0.0027,px),line(grille-0.013,0.005,px));
  let gasket = max(seam,line(p.y-0.247,0.004,px)*plate);
  dye = mix(dye,graphite,gasket);
  h -= 0.0012*gasket;
  let track = fill(rail,px)*(1.0-plate);
  dye = mix(dye,mix(titanium,orange,line(rail+0.019,0.005,px)),track);
  h += 0.003*track;
  metal = mix(metal,0.94,max(track,socket));

  // Screen-printed chevrons, a triangular warning, a registration code
  // and a set of calibrated tick marks around the inspection window.
  let label = fill(box(p-vec2f(-0.088,0.198),vec2f(0.104,0.026)),px);
  let bars = fill(fract(27.0*(p.x+p.y))-0.47,px*27.0)*(1.0-smoothstep(0.01,0.032,px));
  dye = mix(dye,mix(graphite,vec3f(1,0.57,0.01),bars),label);
  let warning = p-vec2f(-0.079,0.041);
  let triangle = max(abs(warning.x)*0.866+0.5*warning.y-0.034,-warning.y-0.034);
  let exclaim = max(box(warning,vec2f(0.005,0.026)),0.005-abs(warning.y+0.011));
  let index = floor((p.x+0.15)*58.0);
  let code = line(fract((p.x+0.15)*58.0)-0.5,0.09+0.32*hash2(vec2f(index,id.x)),px*58.0);
  let stamp = code*fill(box(p-vec2f(-0.074,0.29),vec2f(0.084,0.026)),px);
  let rule = fill(abs(p.x-0.207)-0.012,px)*fill(abs(p.y-0.043)-0.15,px)*line(fract(p.y*48.0)-0.5,0.1,48.0*px);
  let markings = max(max(line(triangle,0.006,px),fill(exclaim,px)),max(stamp,rule));
  dye = mix(dye,graphite,markings*plate);

  let wear = cloud(pos*165.0)*0.67+cloud(pos*670.0)*0.33;
  let scratch = smoothstep(0.69,0.88,grain(vec2f(p.x*45.0,p.y*710.0))) * (1.0-smoothstep(0.001,0.005,px));
  dye *= 0.86+0.22*wear-0.46*scratch;
  let levers = line(p.y+0.095,0.017,px)*line(p.x+0.077,0.053,px);
  let indicator = line(p.x+0.080,0.040,px)*line(p.y+0.095,0.006,px);
  dye = mix(dye,graphite,levers);
  let strip = vec3f(0.01,1.58,2.4);
  let bounce = exp(81.0*min(edge,0.0))*(0.074+0.24*running)*(0.4+0.6*eye.z);
  let wall = smoothstep(-0.5*px,0.5*px,edge);
  let under = max(wall,1.0-smoothstep(0.0,0.08,eye.z));
  dye = mix(dye,graphite*(0.65+0.3*wear),under);
  let glow = strip*(mix(bounce,0.023,under) + indicator*(0.27+1.6*running)) + vec3f(0.58,0.08,0)*track*running;
  let height = h+0.00018*wear-0.004*smoothstep(-0.018,0.0,edge);
  var surface = finish(dye,metal,glow,0.23+wear*0.19,height,0.43*plate,0.15);
  surface[3].x = -min(edge,inner);
  return surface;
}

fn cut(p: vec2f, width: f32) -> vec3f {
  let a = abs(p);
  let hull = max(max(a.x-width,a.y-0.418),a.x+a.y-width-0.316);
  let bridge = abs(a.y-0.376)-0.048;
  let port = box(p-vec2f(0.104,0.05),vec2f(0.060,0.144))-0.021;
  let grille = box(p-vec2f(-0.109,-0.239),vec2f(0.101,0.050))-0.012;
  let slit = abs(fract((p.x+0.38*p.y)*30.0)-0.5)-0.224;
  let vent = max(grille,slit/30.0);
  let edge = max(min(hull,bridge),-min(port,vent));
  let paint = max(hull+0.043,-port+0.028);
  return vec3f(edge,grille,paint);
}`, [fields])

export default class extends ReliefMaterial {
  constructor(environment: Texture) {
    super(environment, 0.95)
    this.name = knotData.id
    this.side = DoubleSide
    this.coreMaterial = new Coil(environment)
    const {extra: hatch} = this.applyFinish(fairing(uv(), positionGeometry, tubeEye(), positionView.length(), time))
    this.maskNode = hatch.x.greaterThanEqual(0)
  }
}
