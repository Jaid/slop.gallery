import type {Texture} from 'three/webgpu'

import {positionGeometry, positionView, time, uv, wgslFn} from 'three/tsl'

import {fields} from '../../candidates/gpt_astra/lib/relief/fields.ts'
import {ReliefMaterial, tubeEye} from '../../candidates/gpt_astra/lib/relief/ReliefMaterial.ts'
import knotData from './data.ts'

const window = wgslFn(/* wgsl */`
fn windowRose(uv: vec2f, pos: vec3f, eye: vec3f, dist: f32, t: f32) -> mat4x4f {
  let st = loom(uv);
  let q = st*vec2f(18,2) + vec2f(0.13,0);
  let px = max(0.00001,length(fwidth(q))*0.62);
  let near = 1.0-smoothstep(0.85,3.8,dist);
  let p = fract(q)-0.5;
  let a = abs(p);
  let r = length(p);
  let id = wrap(floor(q),vec2f(18,2));
  let seed = hash2(id);
  let angle = atan2(p.y,p.x+0.000001);
  let sector = round(angle*8.0/tau);
  let z = turn(p,-sector*tau/8.0);
  let petalID = wrap(vec2f(sector,id.x),vec2f(8,18));
  let variation = hash2(petalID+vec2f(0,id.y));
  let ruby = vec3f(1.37,0.005,0.023);
  let wine = vec3f(0.54,0.001,0.129);
  let gold = vec3f(1.68,0.515,0.034);
  let honey = vec3f(1.61,0.149,0.006);
  let sapphire = vec3f(0.006,0.043,0.81);
  let violet = vec3f(0.112,0.003,0.50);

  // Eight intersecting lancets with a second layer of fire-colored tongues.
  // Use distances throughout: the tracery is both a stencil and a relief map.
  let y = abs(z.y);
  let petal = length(vec2f(z.x-0.218,y+0.144))-0.204;
  let flame = length(vec2f(z.x-0.193,y+0.145))-0.171;
  let gem = length(z-vec2f(0.297,0))-0.023;
  let scallop = length(z-vec2f(0.247,0))-0.105;
  let alternate = sq(cos(sector*pi*0.5));
  let spoke = mix(sapphire,violet,variation);
  let red = mix(wine,ruby,0.39+0.61*variation);
  let pane = mix(red,spoke,step(0.63,seed)*(1.0-0.84*alternate));
  var dye = mix(spoke,red,step(0.63,seed))*0.7;
  dye = mix(dye,mix(gold,honey,alternate),fill(scallop,px)*0.82);
  dye = mix(dye,pane,fill(petal,px));
  dye = mix(dye,mix(gold,honey,variation),fill(flame,px));
  dye = mix(dye,vec3f(1.62,1.21,0.55),fill(gem,px));
  let filigree = min(min(abs(flame),abs(gem)),max(abs(scallop),-petal));
  var leading = min(abs(petal)-0.0084,filigree-0.0035);
  leading = min(leading,abs(z.x*0.414214-y)-0.0042);

  // Faceted central boss, beaded outer rail and four smaller windows shared
  // by neighboring roses. Everything meeting a tile edge has mirror symmetry.
  let heart = r-0.094;
  let jewel = r-0.054-0.006*cos(angle*8.0);
  let hub = mix(vec3f(1.85,0.55,0.035),vec3f(2.4,1.62,0.66),fill(jewel,px));
  dye = mix(dye,hub,fill(heart,px));
  leading = mix(leading,min(abs(heart)-0.010,abs(jewel)-0.005),fill(heart-0.014,px));
  let rail = r-0.394;
  let bead = turn(p,-round(angle*40.0/tau)*tau/40.0)-vec2f(0.394,0);
  let cabochon = length(bead)-0.014;
  let rim = abs(rail)-0.023;
  let corner = vec2f(0.5)-a;
  let radius = length(corner);
  let leaf = length(corner-vec2f(0.17))-0.123;
  let trefoil = length(vec2f(max(corner.x,corner.y)-0.089,min(corner.x,corner.y)))-0.058;
  let outer = mix(mix(wine,sapphire,step(0.0,leaf)),gold,fill(trefoil,px));
  let bud = radius-0.041;
  let join = min(min(abs(leaf),abs(trefoil)),min(abs(bud),min(corner.x,corner.y)))-0.005;
  dye = mix(dye,mix(outer,ruby,fill(bud,px)),fill(-rail,px));
  leading = mix(leading,join,fill(-rail,px));
  let buttons = mix(vec3f(0.008,0.012,0.044),vec3f(1.74,0.58,0.09),fill(cabochon,px));
  dye = mix(dye,buttons,fill(rim,px));
  leading = mix(leading,abs(cabochon)-0.0025,fill(rim,px));
  leading = min(leading,abs(rim)-0.007);

  // Hammered glass over a moving caustic. The colored light slips underneath
  // the stationary leadwork with a slightly different ray for every pane.
  let glass = cloud(pos*54.0)*0.53+cloud(pos*162.0)*0.32+cloud(pos*305.0)*0.15;
  let ray = eye.xy*(0.041+0.062*near)*(0.86+0.32*variation);
  let lightRay = p-ray+0.016*glass;
  let inner = 1.0-smoothstep(0.29,0.39,r);
  let phase = tau*(st.x*5.0+st.y)-1.82*t;
  let light = pulse(phase-3.1*eye.y);
  let pool = bell((length(lightRay)-0.23-0.12*sin(phase))*14.0);
  let sun = pow(pulse(phase+12.0*lightRay.x+4.0*lightRay.y),8.0);
  let backlight = (0.32+0.56*light+(0.56*pool+1.25*sun)*inner)*(0.46+glass);
  let lead = fill(leading,px);
  let bevel = smoothstep(-0.002,0.028,leading);
  let shade = (0.28+0.72*bevel)*(1.0-0.993*lead);
  let shine = bell((eye.x+eye.y*0.48+0.45*sin(5.0*z.x+seed*3.0))*8.0);
  let gilt = line(leading+0.005,0.0019,px)*lead;
  let brass = mix(vec3f(0.032,0.014,0.003),vec3f(1,0.51,0.083),gilt);
  let glow = dye*backlight*shade*(0.45+0.65*eye.z) + vec3f(1.15,0.72,0.26)*shine*gilt;
  let relief = 0.0016*glass+0.0011*bevel+0.0026*lead+0.00055*gilt;
  return finish(mix(dye*0.12,brass,lead),0.17+lead*0.78,glow,0.19+lead*0.16,relief,0.46-0.37*lead,0.10);
}`, [fields])

export default class extends ReliefMaterial {
  constructor(environment: Texture) {
    super(environment, 0.78)
    this.name = knotData.id
    this.applyFinish(window(uv(), positionGeometry, tubeEye(), positionView.length(), time))
    this.clearcoatNormalNode = this.normalNode
  }
}
