import type {Texture} from 'three/webgpu'

import {vec2} from 'three/tsl'

import {knotCanvas, knotRelief} from '../../candidates/gpt_astra/lib/knotCanvas.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {proceduralNormal} from '../../lib/proceduralNormal.ts'
import knotData from './data.ts'

// Both families contain even numbers of cords on both cycles. The product of
// cosines alternates the shed at every crossing without discrete vertex IDs.
const loom = /* wgsl */ `
fn cords(chart: vec2f, t: f32, close: f32) -> vec2f {
  let draw = 0.095*sin(6.2831853*(chart.x*4.0+chart.y)-1.12*t)*(1.0-0.64*close);
  return chart.y*6.0+vec2f(1,-1)*(chart.x*28.0+draw);
}
fn crossing(ab: vec2f) -> vec2f {
  let dome = cos(3.14159265*ab);
  return 0.020*(abs(dome)-1.0)+vec2f(0.019,-0.019)*dome.x*dome.y;
}
`
const relief = knotRelief(/* wgsl */ `
fn plait(chart: vec2f, t: f32, close: f32) -> f32 {
  let heights = crossing(cords(chart,t,close));
  return max(heights.x,heights.y);
}
${loom}`)
const brocade = knotCanvas(/* wgsl */ `
fn floss(chart: vec2f, v: vec3f, t: f32, close: f32, pos: vec3f) -> vec4f {
  let ab = cords(chart,t,close);
  let h = crossing(ab);
  let aa = footprint(ab);
  let warp = h.x>h.y;
  let s = select(ab.yx,ab,warp);
  let f = fract(s.x+0.5)-0.5;
  let thread = floor(s.x+0.5);
  let side = select(-1.0,1.0,warp);
  let around = asin(clamp(2.0*f,-1.0,1.0))/3.14159265;
  let theta = 3.14159265*around;
  let top = max(h.x,h.y);
  let split = smoothstep(0.0001,0.015,abs(h.x-h.y));
  let exposure = smoothstep(-0.02,0.012,top);
  let ao = (0.13+0.87*split)*(0.17+0.83*exposure);

  // Five rolling plies, a laid gold wire and individual filaments within each ply.
  let along = s.y*side;
  let lay = around*5.0+along*2.0;
  let tuft = fract(lay)-0.5;
  let ply = cos(tau*tuft)*resolve(aa*4.9);
  let strand = lay*8.0+along*3.0+0.34*sin(tau*lay);
  let threadAA = aa*54.0;
  let fine = resolve(threadAA);
  let fiber = cos(tau*strand)*fine;
  let filament = noise(vec2f(2.0*sin(tau*strand*0.5),12.0*cos(tau*along/2.0)));
  let floss = (0.91+0.14*ply+0.17*fiber+(filament-0.5)*fine*0.55);
  let braid = stroke(abs(f)-0.293,0.03,aa);
  let chevron = fract(thread/2.0);
  let piping = select(braid,0.0,chevron>0.25);
  let wire = max(piping,select(0.0,stroke(f,0.029,aa),!warp && chevron>0.25));
  let gilt = select(0.0,1.0,warp && chevron>0.25);
  let metal = max(gilt,wire);

  // The colored heart travels in the opposite direction to the tension wave.
  let wave = tau*(chart.x*3.0-chart.y)+0.91*t;
  let pulse = 0.5+0.5*sin(wave);
  let throat = sq(pulse)*sq(pulse);
  let midnight = vec3f(0.002,0.011,0.039);
  let mallard = mix(vec3f(0.001,0.076,0.078),vec3f(0.001,0.47,0.22),throat);
  let teal = mix(midnight,mallard,select(0.13,1.0,chevron>0.25));
  let sky = mix(vec3f(0.001,0.049,0.26),vec3f(0.004,0.85,0.81),0.11+0.83*pulse);
  let enamel = mix(teal,sky,select(0.0,1.0,warp));
  let gold = mix(vec3f(0.82,0.295,0.052),vec3f(1.0,0.76,0.29),0.56+0.43*cos(wave-0.7));
  let dye = mix(enamel,gold,metal);
  // Cylindrical fiber highlight. Lobe splits as the filament helix catches the light.
  let eye = dot(v.xy,normalize(vec2f(0.54*side,1.0)));
  let phi = 1.16*theta-0.73*eye+0.28*ply+0.15*sin(3.14159265*along);
  let flash = exp(-sq(3.4*phi));
  let luster = mix(vec3f(0.09,0.74,1.0),vec3f(1.0,0.78,0.31),metal);
  let shine = flash*(0.059+0.175*close)*(1.0+0.26*fiber);
  let silk = (dye*floss*(0.83+0.23*cos(theta))+luster*shine)*ao;
  return vec4f(silk,top+0.00096*ply+0.00015*fiber+0.0011*wire);
}
${loom}`)

export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.79)
    this.name = knotData.id
    this.segments = {
      along: 256,
      around: 64,
    }
    this.positionNode = relief()
    const silk = brocade()
    this.colorNode = silk.rgb
    this.normalNode = proceduralNormal(silk.w, 0.76)
    const gold = silk.r.sub(silk.b).smoothstep(0.04, 0.37)
    this.metalnessNode = gold.mul(0.89)
    this.roughnessNode = gold.mul(-0.23).add(0.49)
    this.sheen = 0.16
    this.specularIntensity = 0.39
    this.sheenColor.set(0x92_E6_FA)
    this.sheenRoughness = 0.53
    this.anisotropyNode = vec2(0.52, -0.26)
    this.emissiveNode = silk.rgb.mul(0.067)
  }
}
