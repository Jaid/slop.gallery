import type {Node, Texture} from 'three/webgpu'

import {lerp} from 'math'
import {normalGeometry, sampler, texture3D, time, uv, varying, vec3, wgsl, wgslFn} from 'three/tsl'
import {Data3DTexture, LinearFilter, RepeatWrapping} from 'three/webgpu'

import {surfaceView, tubeExtent} from '../../candidates/gpt_astra/lib/surfaceTools.ts'
import {tubeCells} from '../../candidates/gpt_astra/lib/tubeMetric.ts'
import {knotCurve} from '../../lib/knotCurve.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {TAU} from '../../lib/TAU.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import knotData from './data.ts'

const light = wgsl(`
fn constellation(cell: vec3f) -> vec4f {
  var q = fract(cell.xyzx * vec4f(.1031,.1030,.0973,.1099));
  q += dot(q,q.wzxy+33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}

// Integrate an unresolved sun at the point of closest approach rather than hoping
// that a march sample hits it. A tent along the ray shares its energy across steps.
fn suns(p: vec3f, rd: vec3f, axis: vec3f, stepSize: f32, scale: f32, px: f32, t: f32, giant: bool) -> vec3f {
  let q = p*scale;
  let id = constellation(floor(q));
  let delta = .32+.36*id.xyz-fract(q);
  let along = dot(rd,delta);
  let crossSection = delta-rd*along;
  let d2 = dot(crossSection,crossSection);
  let fade = max(0.,1.-abs(along)/(scale*stepSize));
  let gate = select(.62,.42,giant);
  if (id.w<gate || fade<=0. || d2>.041) { return vec3f(0.); }
  let radius = .006+.020*pow((id.w-gate)/(1.-gate),3.);
  let pixel = min(.064,px*scale);
  let sigma2 = radius*radius+pixel*pixel;
  let disk = exp(-d2/sigma2)*radius*radius/sigma2;
  let d = sqrt(d2);
  let cut = 1.-smoothstep(.124,.2,d);
  var glow = .048*exp(-d*25.);
  if (giant) {
    let x = dot(crossSection,axis);
    let y = dot(crossSection,cross(rd,axis));
    let w = min(abs(x),abs(y));
    let spread = .007 + pixel;
    glow += 1.65*exp(-w/spread - d*14.)*.007/spread + .119*exp(-d*22.);
  }
  let flash = .83+.25*sin(2.42*t+id.y*174.);
  let tint = mix(vec3f(.37,.69,1.),vec3f(1.,.51,.21),smoothstep(.45,.87,id.z));
  let flux = mix(1.7,12.,id.w*id.w)*flash*fade*cut;
  return (disk*(.45+.55*tint)+glow*tint)*flux;
}

// Fine grains trapped in the glass. Sample in tube coordinates so that a grazing
// observer sees a stable, compressed star field instead of a slice through 3D noise.
fn pinpricks(uv: vec2f, period: vec2f, t: f32, radius: f32) -> vec3f {
  let q = uv*period;
  let cell = floor(q);
  let id = constellation(vec3f(cell-period*floor(cell/period),period.y));
  let centered = fract(q)-(.25+.5*id.xy);
  let d2 = dot(centered,centered);
  let w = min(.14, .31*length(fwidth(q)));
  let variance = radius*radius + w*w;
  let disk = exp(-d2/variance) * radius*radius/variance;
  let tint = mix(vec3f(.33,.56,1.),vec3f(1.,.61,.38),id.z);
  let pulse = .9+.34*sin(52.*id.y+t*(.9+id.z));
  return tint*disk*pulse*smoothstep(.57,1.,id.w);
}

fn plasma(volume: texture_3d<f32>, smp: sampler, p: vec3f, t: f32, near: f32) -> vec4f {
  let drift = vec3f(.014,.007,-.009)*t;
  let a = textureSampleLevel(volume,smp,p*.63+drift,0.)-.5;
  let b = textureSampleLevel(volume,smp,p.zxy*1.14+.24*a.xyz-drift.yzx,0.)-.5;
  let fold = vec3f(a.y, b.x, a.z) * .098;
  let c = textureSampleLevel(volume,smp,p.yzx*3.1+fold*3.+drift.zxy,0.)-.5;
  let detail = textureSampleLevel(volume,smp,p*8.7+.17*c.xyz,0.)-.5;
  let body = .91*a.x+.5*b.z+.17*c.x+.067*detail.w;
  let dust = smoothstep(.042,.29,body);
  let temp = .52+1.23*a.w+.23*b.y+.26*sin(8.*p.y+5.*p.x-.34*t);
  // Violet shadow, ionized blue-green gas, then peach-colored pillars of dust.
  let oxygen = mix(vec3f(.042,.009,.61),vec3f(.002,1.05,1.16),smoothstep(.015,.42,temp));
  let hydrogen = mix(vec3f(1.08,.015,.29),vec3f(1.74,.61,.038),smoothstep(.51,.91,temp));
  let gas = mix(oxygen,hydrogen,smoothstep(.43,.62,temp));
  let mass = clamp(.55+1.24*a.z+.84*b.w,0.,1.);
  let activity = mass*mass*(.58+near*.5);
  let front = abs(body-.016);
  let smoke = exp(-12.*front);
  let lace = exp(-63.*front);
  let sparks = smoothstep(.08,.38,b.x+.43*c.y+.26*detail.x);
  let frontLight = mix(gas,vec3f(.84,.9,1.),.38*sparks);
  let flux = gas*(.144*smoke+.009) + frontLight*lace*(1.46+4.4*sparks);
  let haze = mix(vec3f(.014,.022,.12),vec3f(.18,.012,.15),smoothstep(.29,.83,temp));
  let opacity = dust*(2.45 + 4.85*smoothstep(-.18,.27,b.w+c.y*.34)) + .41;
  return vec4f(flux*activity*2.3 + haze*(.12+mass*.26),opacity);
}

// Resolve the foreground shock sheet separately at full pixel frequency. Its ridges
// would be much thinner than a volume step. Advect it with the same flow as the gas.
fn shock(volume: texture_3d<f32>, smp: sampler, p: vec3f, t: f32, px: f32) -> vec4f {
  let drift = vec3f(.014,.007,-.009)*t;
  let a = textureSampleLevel(volume,smp,p*.63+drift,0.)-.5;
  let b = textureSampleLevel(volume,smp,p.zxy*1.14+.24*a.xyz-drift.yzx,0.)-.5;
  let warp = p.yzx + .175*a.xyz + .075*b.zyw;
  let c = textureSampleLevel(volume,smp,warp*3.1+drift.zxy,0.)-.5;
  let d = textureSampleLevel(volume,smp,warp.yzx*7.7+.23*c.wyz+drift,0.)-.5;
  let e = textureSampleLevel(volume,smp,warp.xyz*15.3+.16*d.zxy,0.)-.5;
  let scaling = 1.-smoothstep(.00045,.003,px);
  let density = a.x+.68*b.z+.34*c.x+.135*d.x+.058*e.x*scaling;
  let w = min(.086, .6*fwidth(density));
  let front = abs(density+.07);
  let core = .019/(w+.019) * exp(-front/(.019+w));
  let threads = .016/(w+.016) * exp(-abs(front-.064-.07*d.w)/(.016+w));
  let field = clamp(.45+1.2*a.y+1.9*b.w + .96*c.y+.43*d.w,0.,1.);
  let energy = (.23*exp(-8.*front)+1.85*core+.38*threads)*field*field;
  let temp = .52+1.23*a.w+.23*b.y+.26*sin(8.*p.y+5.*p.x-.34*t);
  let ice = mix(vec3f(.39,.085,1.62),vec3f(.008,1.13,1.4),smoothstep(.005,.36,temp));
  let fire = mix(vec3f(2.41,.068,.47),vec3f(2.67,.88,.086),smoothstep(.55,.78,temp));
  let hue = mix(ice,fire,smoothstep(.43,.58,temp));
  let shadow = smoothstep(.02,.23,density+.07);
  return vec4f(hue*energy, .98-.87*shadow);
}
`)
const size = 64
function fields() {
  let state = 0x32_7C_12_D9
  const random = () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return state / 0x80_00_00_00
  }
  const data = new Float32Array(4 * size ** 3)
  for (let cells = 8; cells <= size; cells *= 2) {
    const scale = size / cells
    const weight = 0.43 * (8 / cells) ** 0.9
    const lattice = new Float32Array(4 * cells ** 3)
    for (let i = 0; i < lattice.length; i++) {
      lattice[i] = random()
    }
    const lo = Array.from({length: size}, (_, i) => 4 * Math.floor(i / scale))
    const hi = lo.map(x => (x + 4) % (4 * cells))
    const smooth = lo.map((_, i) => {
      const t = i % scale / scale
      return t * t * (3 - 2 * t)
    })
    let index = 0
    for (let z = 0; z < size; z++) {
      const front = cells * cells * lo[z]
      const back = cells * cells * hi[z]
      for (let y = 0; y < size; y++) {
        const bottom = cells * lo[y]
        const top = cells * hi[y]
        for (let x = 0; x < size; x++) {
          for (let c = 0; c < 4; c++) {
            const l = lo[x] + c
            const r = hi[x] + c
            const a = lerp(lattice[front + bottom + l], lattice[front + bottom + r], smooth[x])
            const b = lerp(lattice[front + top + l], lattice[front + top + r], smooth[x])
            const d = lerp(lattice[back + bottom + l], lattice[back + bottom + r], smooth[x])
            const e = lerp(lattice[back + top + l], lattice[back + top + r], smooth[x])
            data[index++] += weight * lerp(lerp(a, b, smooth[y]), lerp(d, e, smooth[y]), smooth[z])
          }
        }
      }
    }
  }
  const bytes = new Uint8ClampedArray(data.length)
  for (const [index, value] of data.entries()) {
    bytes[index] = 255 * (value + 0.5)
  }
  return bytes
}
/** A tileable RGBA volume of four independent fractal fields. Bake the octaves once rather than rebuilding them at every step of every ray. */
class Turbulence extends Data3DTexture {
  constructor() {
    super(fields(), size, size, size)
    this.name = 'Stellar Drift • turbulence'
    this.minFilter = LinearFilter
    this.magFilter = LinearFilter
    this.wrapS = RepeatWrapping
    this.wrapT = RepeatWrapping
    this.wrapR = RepeatWrapping
    this.needsUpdate = true
  }
}
const nebula = wgslFn<[Node, Node, Node, Node, Node, Node, Node, Node]>(`
fn nebula(volume: texture_3d<f32>, smp: sampler, origin: vec3f, view: vec3f, n: vec3f, axis: vec3f, t: f32, near: f32) -> vec3f {
  let rd = refract(-view,n,.748);
  let axial = dot(axis,rd);
  // Approximate the exit by intersecting the tangent cylinder, not a flat back plane.
  let chord = clamp(-.26*dot(n,rd)/max(.37,1.-axial*axial),.14,.36);
  let right = normalize(cross(rd,axis));
  let px = .34*length(fwidth(origin));
  let ds = chord/40.;
  var transmittance = 1.;
  var light = vec3f(0.);
  for (var i=0; i<40; i++) {
    let u = (f32(i)+.5)/40.;
    let p = origin + rd * (chord*u);
    let enclosure = smoothstep(.0,.087,u) * (1.-smoothstep(.69,1.,u));
    let cloud = plasma(volume,smp,p,t,near);
    let giant = suns(p,rd,right,ds,11.,px,t,true);
    let dwarf = suns(p,rd,right,ds,25.,px,t,false);
    let stepLight = cloud.rgb*(ds*10.) + giant + dwarf*(.31+.47*near);
    light += stepLight * (enclosure*transmittance);
    transmittance *= exp(-cloud.w*enclosure*ds*8.);
  }
  let veil = shock(volume,smp,origin+rd*chord*.092,t,px);
  return light*veil.w + veil.rgb;
}`, [light])
const grains = wgslFn<[Node, Node, Node, Node]>(`
fn grains(uv: vec2f, tangentView: vec2f, t: f32, near: f32) -> vec3f {
  let offset = tangentView/${tubeExtent};
  let bright = pinpricks(uv-.006*offset,vec2f(501,57),t,.039);
  let faint = pinpricks(uv-.017*offset,vec2f(914,104),t,.046);
  return (bright*1.3 + faint*.58*near)*near;
}`, [light])

export default class extends KnotMaterial {
  private readonly gas = new Turbulence

  constructor(environment: Texture) {
    super(environment, 0.55)
    this.name = knotData.id
    const field = texture3D(this.gas)
    const {view, p, grazing, distance} = viewerFrame()
    const near = distance.smoothstep(0.85, 4.2).oneMinus()
    const angle = uv().x.mul(2 * TAU)
    const axis = varying(knotCurve(angle.add(0.01)).sub(knotCurve(angle)).normalize()).normalize()
    const dust = nebula(field, sampler(field), p, view, normalGeometry.normalize(), axis, time, near) as Node<'vec3'>
    const silver = grains(tubeCells(uv(), 1, 1), surfaceView(), time, near) as Node<'vec3'>
    const edge = grazing.pow(4)
    this.colorNode = vec3(0.002, 0.003, 0.012)
    this.ior = 1.255
    this.roughness = 0.115
    this.clearcoat = 0.12
    this.clearcoatRoughness = 0.086
    this.emissiveNode = dust.add(silver).mul(edge.mul(-0.69).add(1)).add(vec3(0.026, 0.21, 0.56).mul(edge))
  }

  override dispose() {
    this.gas.dispose()
    super.dispose()
  }
}
