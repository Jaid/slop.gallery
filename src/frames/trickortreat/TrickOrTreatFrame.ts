import type {BufferGeometry} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, vec2} from 'three/tsl'
import {DoubleSide, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, inside, line} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, ornamentMember, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {boundedSmoothPath, fitRepeats, sheet, turned} from '../lib/ornaments.ts'

const licorice = 0
const candy = 1
const foil = 2
const corn = 3
const imageDepth = -0.061
const face = -0.042
const center = 0.06
const orange = hsl.integer(47, 100, 64)
const grape = hsl.integer(306, 89, 49)
const lime = hsl.integer(119, 96, 78)
const berry = hsl.integer(355, 93, 56)
const vanilla = hsl.integer(83, 85, 94)
const profile = FrameProfile.from([-0.005, imageDepth], licorice)
  .line(-0.005, face)
  .arc(0.009, face, 0.5)
  .arc(0.019, face, 0.43)
  .line(0.101, face)
  .arc(0.111, face, 0.43)
  .arc(0.125, face, 0.5)
  .line(0.125, -0.057)
  .arc(0.113, -0.071, 0.18)
  .line(0.113, frameBack)
  .line(-0.005, frameBack)
/** A sweet pinched at both ends. The cellophane twists and flares back out into a crimped fan. */
function taffy(kind: number, detail: number) {
  const outline = boundedSmoothPath([[0, 0.032], [0.019, 0.029], [0.03, 0.019], [0.036, 0.006], [0.044, 0.014], [0.062, 0.024]], detail)
  const sides = 10 * detail
  const half = outline.length - 1
  return sheet(sides, half * 2, (column, row) => {
    const [x, r] = outline[Math.abs(half - row)]
    const theta = column / sides * Math.PI * 2
    const twist = (x / 0.062) ** 2
    const wave = Math.cos(theta * 5 + twist * 2)
    const radius = r * (1 + twist * wave * 0.24)
    const turn = theta + twist * 2
    return [Math.sign(row - half) * (x + 0.003 * wave * twist), Math.cos(turn) * radius, Math.sin(turn) * radius * (1 - 0.41 * twist)]
  }, {
    asDrawn: true,
    wrap: true,
    kind,
  })
}
/** Rounded on every edge, broad at the yellow foot, pinched to a little white tip. */
function kernel(detail: number) {
  const outline = boundedSmoothPath([[0, -0.038], [0.019, -0.037], [0.026, -0.029], [0.023, -0.015], [0.01, 0.031], [0.006, 0.037], [0, 0.039]], detail)
  const sides = 9 * detail
  return sheet(sides, outline.length - 1, (column, row) => {
    const theta = column / sides * Math.PI * 2
    const [r, y] = outline[row]
    return [Math.sin(theta) * r, y, Math.cos(theta) * r * 0.69]
  }, {
    asDrawn: true,
    wrap: true,
    pole: true,
    ownUv: false,
  })
}

/** The evening’s haul, sorted and laid out around the work. */
export default class TrickOrTreatFrame extends PortraitFrame {
  override readonly description = 'A double rope of licorice packed with candy corn and twist-wrapped taffy. Four boiled sweets marbled in spirals pin down the corners.'
  override readonly front = 0.019
  override readonly imageDepth = imageDepth
  override readonly reach = 0.129
  override readonly tint = orange
  override readonly title = 'Trick or treat'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    const detail = frameDetail(budget, 3)
    const parts: Array<[number, BufferGeometry]> = []
    const rosette = boundedSmoothPath([[0, 0], [0.052, 0], [0.064, 0.009], [0.067, 0.022], [0.06, 0.036], [0.047, 0.042], [0, 0.046]], detail)
    parts.push([candy, place(turned(rosette, 30 * detail), corners(x, y, center, face))])
    const counts = fitRepeats(width - 0.058, height - 0.058, 0.204, 10)
    for (const [member, half] of [x, y, x, y].entries()) {
      const count = counts[member % 2]
      const pitch = (2 * half - 0.058) / count
      const scale = Math.min(1, pitch / 0.198)
      const angle = -member * Math.PI / 2
      const at = (i: number, reach: number, z: number) => {
        const out = (member % 2 ? x : y) + reach
        const offset = (i - count / 2) * pitch
        return [offset * Math.cos(angle) - out * Math.sin(angle), offset * Math.sin(angle) + out * Math.cos(angle), z] as const
      }
      const sweets = Array.from({length: count}, (_, i) => ({
        position: at(i + 0.5, center, face + 0.027 * scale),
        angle: angle + 0.3 * Math.sin(i * 3.6 + member * 2 + 1),
        scale,
      }))
      for (const [kind, spots] of Map.groupBy(sweets, (_, i) => (i + member) % 4)) {
        parts.push([foil, place(taffy(kind, detail), spots)])
      }
      parts.push([corn, place(kernel(detail), Array.from({length: count + 1}, (_, i) => ({
        position: at(i, center, face + 0.015 * scale),
        angle: angle + (i % 2 ? Math.PI : 0) + 0.26 * Math.cos(i * 2.4 + member),
        scale,
      })))])
    }
    return assembleFrame([...sweepProfile(profile, x, y), ...parts])
  }

  protected override createMaterials() {
    return [new Licorice, new BoiledSugar, new Wrapper, new CandyCorn]
  }
}

class Licorice extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.43})
    const {reach, along, isOrnament} = frameSurface()
    const edge = line(reach.sub(center).abs().sub(0.046), 0.0044).mul(isOrnament.oneMinus())
    const p = vec2(along, reach).mul(117)
    const pattern = p.x.cos().mul(p.y.cos()).mul(0.5).add(0.5)
    this.colorNode = mix(color(hsl.integer(305, 62, 13)).mul(pattern.add(0.6)), color(orange), edge)
    this.normalNode = heightNormal(pattern.mul(0.0007))
  }
}
class BoiledSugar extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      roughness: 0.32,
      clearcoat: 0.63,
    })
    const {plane, position} = frameSurface()
    const p = plane.div(0.067)
    const r = p.length()
    const flavor = position.x.mul(position.y).greaterThan(0)
    const coil = p.y.atan(p.x).add(r.mul(5.5)).mul(4).cos()
    const ridge = coil.abs().sqrt()
    const syrup = mix(flavor.select(color(orange), color(grape)), flavor.select(color(hsl.integer(300, 58, 12)), color(lime)), inside(coil))
    this.colorNode = mix(color(vanilla), syrup, ridge.smoothstep(0.26, 0.39))
    this.normalNode = heightNormal(ridge.mul(0.003))
  }
}
class Wrapper extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      side: DoubleSide,
      envMap: frameStudio,
      metalness: 0.32,
      clearcoat: 0.6,
      roughness: 0.29,
    })
    const {plane, member} = frameSurface()
    const kind = member.round().sub(ornamentMember)
    const u = plane.x
    const v = plane.y.sub(0.5)
    const crinkle = mx_noise_float(plane.mul(vec2(35, 18)))
    const stripe = line(v.mul(8).add(u.mul(3)).fract().sub(0.5), 0.096)
    const dot = inside(vec2(u.mul(9).add(v.mul(12).floor().mul(0.5)), v.mul(12)).fract().sub(0.5).length().sub(0.248))
    const print = kind.lessThan(2).select(stripe, dot)
    const wrap = kind.lessThan(2).select(kind.equal(0).select(color(grape), color(lime)), kind.equal(2).select(color(orange), color(berry)))
    const bands = line(v.abs().sub(0.3), 0.031).max(line(v.abs().sub(0.47), 0.015))
    this.colorNode = mix(mix(wrap, color(vanilla), print), color(hsl.integer(79, 99, 69)), bands)
    this.normalNode = heightNormal(crinkle.mul(v.abs().pow(2).mul(0.004).add(0.00014)))
    this.metalnessNode = float(0.23).add(bands.mul(0.63))
  }
}
class CandyCorn extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      roughness: 0.41,
      clearcoat: 0.22,
    })
    const {position, across} = frameSurface()
    const y = across.add(mx_noise_float(position.mul(98)).mul(0.001))
    this.colorNode = mix(mix(color(hsl.integer(92, 100, 81)), color(orange), y.smoothstep(-0.016, -0.014)), color(vanilla), y.smoothstep(0.014, 0.016))
    this.normalNode = heightNormal(mx_noise_float(position.mul(534)).mul(0.000042))
  }
}
