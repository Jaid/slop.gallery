import type {Palette} from './Smith.ts'
import type {BufferGeometry, Node} from 'three/webgpu'

import {heightNormal, visibleDetail} from 'material-graph-kit'
import {attribute, float, luminance, max, mix, mx_noise_float, positionLocal, texture, vec2, vec3} from 'three/tsl'
import {DataTexture, DoubleSide, EquirectangularReflectionMapping, FloatType, LinearFilter, LinearMipmapLinearFilter, MeshStandardNodeMaterial, RedFormat, RepeatWrapping, RGBAFormat} from 'three/webgpu'

import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {steelMask} from './plating.ts'
import {Inlay, voidBlack, wear} from './Smith.ts'

/** A tiny relief map of a pair of rows of four-in-one mail. One link to either side, the two over it leaning the other way. */
function links() {
  const size = 96
  const data = new Uint8Array(size * size)
  for (let i = 0; i < data.length; i++) {
    const u = (i % size + 0.5) / size
    const v = (Math.floor(i / size) + 0.5) / size
    let metal = 0
    for (let j = -1; j <= 3; j++) {
      const x = u - j / 2 - Math.round(u - j / 2)
      const y = v - j / 2
      const tilt = j % 2 ? -0.5 : 0.5
      const d = Math.hypot((x + tilt * y) / 0.38, (y - tilt * x) / 0.52)
      if (Math.abs(d - 1) < 0.29) {
        metal = (0.72 - 0.38 * y) * Math.sqrt(1 - ((d - 1) / 0.29) ** 2)
      }
    }
    data[i] = Math.round(metal * 255)
  }
  const map = new DataTexture(data, size, size, RedFormat)
  map.name = 'Alternating links'
  map.wrapS = RepeatWrapping
  map.wrapT = RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}
/** Like the gallery’s studio, but with tall mullions, the narrow amber spill from the Lodge to the west and a dark stone floor. PMREM filters the lights at the roughness of each plate. */
function armory() {
  const w = 256
  const h = 128
  const data = new Float32Array(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const u = (i % w + 0.5) / w
    const v = (Math.floor(i / w) + 0.5) / h
    const panel = (x: number, y: number, width: number, height: number) => {
      const dx = Math.abs(u - x)
      return Math.exp(-((Math.min(dx, 1 - dx) / width) ** 6) - ((v - y) / height) ** 6)
    }
    const gold = panel(0.98, 0.54, 0.041, 0.145) * 2.8 + panel(0.91, 0.53, 0.006, 0.135) * 3.2 + panel(0.41, 0.38, 0.024, 0.1) * 0.8
    const silver = (panel(0.62, 0.53, 0.024, 0.21) + panel(0.68, 0.51, 0.009, 0.22)) * 3.6 + panel(0.22, 0.59, 0.08, 0.15) * 1.8
    const soft = panel(0.8, 0.69, 0.135, 0.085) * 2.1 + panel(0.77, 0.27, 0.11, 0.09) * 0.52 + panel(0.44, 0.58, 0.04, 0.19) * 0.8
    const base = 0.038 + 0.09 * v + soft
    data[i * 4] = base + gold + silver * 0.83
    data[i * 4 + 1] = base * 0.96 + gold * 0.46 + silver * 0.94
    data[i * 4 + 2] = base * 0.92 + gold * 0.14 + silver * 1.05
    data[i * 4 + 3] = 1
  }
  const map = new DataTexture(data, w, h, RGBAFormat, FloatType)
  map.name = 'Armory light'
  map.mapping = EquirectangularReflectionMapping
  map.wrapS = RepeatWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearFilter
  map.needsUpdate = true
  return map
}
function treatment() {
  const alloy = attribute<'vec4'>('alloy', 'vec4')
  const mask = attribute<'vec4'>('treatment', 'vec4')
  const metal = mask.x.abs()
  const exposed = mask.y.max(0)
  const tucked = mask.y.negate().max(0)
  const p = positionLocal
  const footprint = max(p.x.fwidth(), p.y.fwidth(), p.z.fwidth())
  // The stake left long, shallow facets under the polish and the hammer much smaller ones. Only the protected parts keep their crust.
  const marks = (frequency: number, stretch: Node<'vec3'> = vec3(1)) => mx_noise_float(p.mul(frequency).mul(stretch)).mul(visibleDetail(footprint, 1 / frequency))
  const planes = marks(27, vec3(1, 0.76, 0.9))
  const blows = marks(87)
  const grain = marks(680, vec3(0.3, 1, 0.36))
  const scratches = marks(910, vec3(1, 0.037, 0.85)).smoothstep(0.4, 0.69)
  const oxide = tucked.mul(blows.add(planes.mul(0.48)).smoothstep(-0.15, 0.55)).mul(metal).mul(0.39)
  const polish = exposed.mul(0.19).add(planes.mul(0.09)).add(blows.mul(0.065)).add(grain.mul(0.12))
  const mail = mask.x.lessThan(0).select(texture(links(), mask.zw).r, float(0))
  const rings = mask.x.lessThan(0).select(mail.mul(1.38).add(0.09), float(1))
  // The pickup’s black breath decals are just 0.6 mm above the ventail. Where its coarse chords meet the beak they can dip back into the steel, breaking a slot in two. Continue their ink on the visor itself, never offset or remodel it.
  const angle = mask.z
  const flute = angle.sub(18).div(8).round().clamp(0, 4).mul(8).add(18)
  const d = max(angle.sub(flute).abs().sub(1.7), mask.w.sub(100).abs().sub(9))
  const aa = d.fwidth().clamp(0.06, 1.8)
  const solid = d.smoothstep(aa.negate(), aa)
  const tint = mix(alloy.rgb.mul(polish.add(1)), vec3(0.112, 0.044, 0.018), oxide)
  const color = mix(vec3(0.004, 0.003, 0.003), tint.mul(tucked.mul(-0.63).add(1)).mul(rings), solid).toVar()
  const metallic = metal.mul(oxide.oneMinus()).mul(solid).toVar()
  const rough = solid.oneMinus().mul(0.73).add(alloy.a).sub(polish.mul(0.72)).add(oxide.mul(0.29)).add(tucked.mul(0.09)).add(scratches.mul(0.18)).clamp(0.21, 0.96).toVar()
  const raised = planes.mul(0.00038).add(blows.mul(0.00011)).add(grain.mul(0.000021)).sub(scratches.mul(0.000059))
  const relief = raised.mul(exposed.oneMinus()).add(mail.mul(0.00072).mul(visibleDetail(footprint, 0.005)))
  return {
    aoNode: tucked.mul(-0.79).add(1),
    colorNode: color,
    envMap: armory(),
    metalnessNode: metallic,
    mrtNode: new MaterialOutputsNode({metalrough: vec2(luminance(color).mul(metallic), rough)}),
    normalNode: heightNormal(relief),
    roughnessNode: rough,
  }
}
// Like the gallery’s studio, both textures and the graph are borrowed by the harness and every copy of the helmet.
let shared: ReturnType<typeof treatment> | undefined
export function temperedSteel(indoors = true) {
  const material = new MeshStandardNodeMaterial({side: DoubleSide})
  material.name = 'Planished plate'
  shared ??= treatment()
  Object.assign(material, shared)
  material.envMapIntensity = 0.55
  return indoors ? lightIndoors(material) : material
}

/** Follow the visor, comb and gorget of the existing pickup, without changing even its triangulation. */
export function temperHelmet(geometry: BufferGeometry, {field, roll, stud, highlight}: Palette) {
  const mask = geometry.getAttribute(steelMask.name)
  const p = geometry.getAttribute('position')
  const inlay = new Inlay
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const phi = Math.atan2(Math.hypot(x, z), y - 0.229) * 180 / Math.PI
    const visor = z > Math.abs(x) * 0.174
    const band = visor && (Math.abs(phi - 64) < 2.1 || Math.abs(phi - 83) < 1.5 || Math.abs(phi - 120) < 1)
    const comb = y > 0.285 && Math.abs(x) < 0.006
    const theta = Math.atan2(Math.abs(x), z) * 180 / Math.PI
    if (mask.getX(i)) {
      inlay.add(voidBlack)
    } else if (mask.getY(i) > 0.3) {
      inlay.add(stud)
    } else if (mask.getY(i) < 0.1) {
      inlay.add(y < 0.012 || Math.abs(y - 0.066) < 0.002 ? roll : wear(field, y > 0.09 ? -0.6 : -0.15))
    } else {
      inlay.add(band || comb ? roll : (visor && phi > 64 && phi < 120 ? highlight : wear(field, phi > 120 ? -0.4 : 0)), theta, phi)
    }
  }
  inlay.apply(geometry)
  return temperedSteel(false)
}
