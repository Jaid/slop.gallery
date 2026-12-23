import type {Node, Texture} from 'three/webgpu'

import {normalLocal, time, vec3, wgslFn} from 'three/tsl'

import {brushes, knotCanvas} from '../../candidates/gpt_astra/lib/knotCanvas.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {proceduralNormal} from '../../lib/proceduralNormal.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import knotData from './data.ts'

const cordial = knotCanvas(/* wgsl */ `
fn fruit(chart: vec2f, v: vec3f, t: f32, close: f32, pos: vec3f) -> vec4f {
  let atlas = chart*vec2f(18,2)+vec2f(0.0,0.5);
  let aa = footprint(atlas);
  // Little beads of condensation act as positive lenses on the glass.
  let tile = atlas*13.0;
  let seed = rand3(wrap(floor(tile),vec2f(234,26)));
  let p = fract(tile)-0.25-seed.xy*0.5;
  let radius = 0.045+0.192*sq(seed.y);
  let d = length(p)/radius;
  let bead = fill(length(p)-radius,min(0.055,13.0*aa))*step(0.59,seed.z)*resolve(aa*16.0);
  let cap = sqrt(saturate(1.0-d*d))*bead;
  let ray = under(v);
  let q = atlas-0.18*ray-p*(0.19*cap);
  let drift = sin(0.71*t+tau*chart.x*4.0);
  let tang = 0.5+0.5*sin(tau*(3.0*chart.x+chart.y)+1.4*drift+1.15*v.x);
  let ripple = cloud(pos.xy*8.0+pos.z*6.0+ray+t*0.053);
  let light = 0.78+0.34*sin(tau*ripple+2.5*v.y);
  let soda = mix(vec3f(0.38,0.007,0.0007),vec3f(1.12,0.49,0.002),tang);
  var juice = soda*light;
  // A second, more distant batch shows through the gaps between slices.
  for (var layer=0; layer<2; layer++) {
    let front = layer==1;
    let depth = select(0.28,0.0,front);
    let plane = q-ray*depth+select(vec2f(0.48,0.51),vec2f(0),front);
    let x = plane.x+floor(plane.y)*0.5-0.038*t;
    let id = vec2f(floor(x)-floor(plane.y*0.5),floor(plane.y));
    let rnd = rand3(wrap(id,vec2f(18,2))+f32(layer)*327.0);
    let a = 0.21*t*(0.74+rnd.x)+rnd.z*51.0;
    let center = vec2f(0.047*cos(a),0.065*sin(a*2.7));
    let cut = turn(vec2f(fract(x),fract(plane.y))-0.5-center,a);
    let scale = 0.366+0.066*rnd.y;
    let fruit = cut*vec2f(1.0,1.0+0.31*rnd.x)/scale;
    let r = length(fruit);
    let f = aa/scale;
    let orange = rnd.z<0.44;
    let lime = rnd.z>0.71;
    let pulp = select(select(vec3f(1.44,0.57,0.001),vec3f(1.48,0.046,0.002),orange),vec3f(0.208,0.81,0.006),lime);
    let skin = select(select(vec3f(1.0,0.37,0.001),vec3f(0.41,0.015,0.001),orange),vec3f(0.008,0.158,0.001),lime);
    let cream = vec3f(1.71,1.3,0.56);
    let pores = noise(fruit*85.0);
    let grain = noise(fruit*17.0);
    let shell = r+0.012*(grain-0.5);
    let wedges = 9.0+floor(rnd.y*4.0);
    let angle = fract(polar(fruit))*wedges+0.085*grain;
    let slice = fract(angle)-0.5;
    let width = r*tau/wedges;
    let membrane = (0.50-abs(slice))*width;
    let wall = min(min(membrane,0.826-shell),r-0.11);
    let flesh = smoothstep(0.0,0.037+f,wall);
    // Radial, elongated vesicles with bright translucent rims and a warmer interior.
    let cells = vec2f(slice*width*34.0,r*7.0+floor(angle)*3.0)+0.34*grain;
    let vesicle = fract(cells)-0.5;
    let dist = length(vesicle);
    let shine = exp(-sq((dist-0.372)*15.0));
    let fiber = (0.74+0.32*pores+0.57*shine)*resolve(aa*49.0);
    let tint = pulp*mix(0.92,fiber,resolve(aa*85.0))*(0.24+0.73*grain+0.15*close);
    let rind = skin*(0.63+0.56*pores+0.62*exp(-sq((shell-0.974)*54.0)));
    let pith = cream*(0.64+0.35*pores+0.23*grain);
    var wedge = mix(mix(pith,tint,flesh),rind,smoothstep(0.87-f,0.908+f,shell));
    let pip = vec2f(slice*width,(r-0.236)*0.41);
    let kernel = fill(length(pip)-0.022,f)*step(0.76,rand3(vec2f(floor(angle),57)).x);
    wedge = mix(wedge,cream,kernel);
    let mask = fill(shell-1.0,f)*select(0.19,1.0,front);
    let shadow = exp(-sq((shell-1.0)*12.0));
    juice = mix(juice*(1.0-0.53*shadow),wedge,mask);
  }
  let edge = sq(1.0-v.z);
  juice *= (1.0-0.77*edge)*(1.0-0.46*bead*saturate(d*d));
  let caustic = exp(-sq((v.z-0.29)*15.0))*(0.19+0.44*ripple);
  juice += vec3f(1.0,0.69,0.12)*caustic;
  return vec4f(juice,cap*radius);
}
`)
// A ray segment through an upward-moving field of bubbles in object space.
// The two grids use different rise speeds so the small bubbles trail the large ones.
const carbonation = wgslFn<[Node<'vec3'>, Node<'vec3'>, Node<'vec3'>, Node<'float'>]>(/* wgsl */ `
fn soda(p: vec3f, n: vec3f, v: vec3f, t: f32) -> vec2f {
  let ray = refract(-v,n,0.735);
  let aa = max(0.00001,length(fwidth(p))*0.54);
  let sun = normalize(vec3f(-0.46,0.78,0.43));
  var through = 1.0;
  var glint = 0.0;
  for (var k=0; k<2; k++) {
    let grid = select(18.0,37.0,k==1);
    let flow = p*grid-vec3f(0,t*select(0.94,1.37,k==1),0);
    let blur = min(0.09,aa*grid);
    // Sphere centers are at least 0.29 cells from the boundary. A fixed
    // spacing of 0.34 cells covers their chords; evaluate each cell once.
    var previous = vec3f(-1e7);
    for (var i=0; i<7; i++) {
      let id = floor(flow+ray*(0.34*f32(i)));
      if (any(previous!=id)) {
        previous = id;
        let identity = id.xy+vec2f(137.0,291.0)*id.z;
        let rnd = rand3(identity);
        let gate = rand3(identity+511.0);
        let center = id+0.29+rnd*0.42;
        let q = flow-center;
        let z = -dot(q,ray);
        let impact = q+z*ray;
        let radius = 0.056+0.15*sq(gate.y);
        let d = length(impact);
        let mask = fill(d-radius,blur)*smoothstep(0.05,0.39,z)*fill(z-1.63,0.33);
        let visible = mask*step(0.26,gate.x)*resolve(aa*grid*2.0);
        let edge = saturate(d/radius);
        let normal = impact/max(radius,d)-ray*sqrt(saturate(1.0-sq(edge)));
        let gleam = pow(saturate(dot(reflect(ray,normal),sun)),14.0);
        let arc = sq(edge)*saturate(-dot(sun,normal));
        through *= 1.0-visible*(0.32+0.59*edge);
        glint += visible*(gleam*4.0+arc*0.91);
      }
    }
  }
  return vec2f(through,glint);
}
`, [brushes])

export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.61)
    this.name = knotData.id
    const {view, p} = viewerFrame()
    const bubbles = (carbonation(p, normalLocal.normalize(), view, time) as Node<'vec2'>).toVar()
    const soda = cordial()
    const light = soda.rgb.mul(bubbles.x)
    this.colorNode = light.mul(0.53)
    this.emissiveNode = light.mul(0.33).add(vec3(1, 0.95, 0.74).mul(bubbles.y))
    this.normalNode = proceduralNormal(soda.w, 0.028)
    this.specularIntensity = 0.21
    this.roughness = 0.24
    this.clearcoat = 0.84
    this.clearcoatRoughness = 0.047
    this.clearcoatNormalNode = this.normalNode
  }
}
