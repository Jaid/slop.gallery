import type {Placement} from '../lib/frameGeometry.ts'
import type {FrameSurface} from '../lib/materials/frameAttributes.ts'
import type {Node} from 'three/webgpu'

import {clamp} from 'math'
import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, select, vec2, vec3} from 'three/tsl'
import {DoubleSide, MeshPhysicalNodeMaterial} from 'three/webgpu'
import {walnut} from 'wood-materials/timbers.ts'

import {heightNormal, inside, insideBy, line, visibleDetail} from '#src/lib/materials/filters.ts'
import moving from '#src/lib/materials/moving.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {joinFrame, ornamentMember, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {footprintOf} from '../lib/materials/carving.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import {brass} from '../lib/materials/FrameMetalMaterial.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import FrameWoodMaterial from '../lib/materials/FrameWoodMaterial.ts'
import SatinMetalMaterial from '../lib/materials/SatinMetalMaterial.ts'
import {pipe, sheet, turned} from '../lib/ornaments.ts'
import goose from './goose.ts'

type Float = Node<'float'>

const wood = 0
const gilt = 1
const cloth = 2
const imageDepth = -0.06
/** the pole over the picture and how far out the two standards hang */
const rod = 0.116
const axis = 0.0855
const profile = FrameProfile.from([-0.004, imageDepth], gilt)
  .line(-0.004, -0.05)
  .arc(0.0065, -0.05, 0.5)
  .line(0.0095, -0.055, {material: wood})
  .ogee(0.037, -0.038)
  .line(0.042, -0.038)
  .arc(0.0485, -0.038, 0.43, {material: gilt})
  .line(0.0525, -0.045, {material: wood})
  .line(0.0525, frameBack)
  .line(-0.004, frameBack)
/** the pieces of cloth by their kinds; a standard is `hanging` plus the times its charge repeats */
const pieces = {
  swag: 0,
  fringe: 1,
  tassel: 2,
  hanging: 4,
} as const
/** A standard hanging straight down from its loops: deep pipes of silk at the top that open toward two points at the foot. */
function hanging(height: number, detail: number) {
  const columns = 26 * detail
  const rows = 22 * detail
  const length = height + rod + 0.127
  const repeats = Math.max(1, Math.round((length - 0.1) / 0.215))
  const width = 0.111
  return {
    length,
    part: sheet(columns, rows, (column, row) => {
      const u = column / columns
      const v = row / rows
      const down = v * length
      // Two points at the foot, cut up between them.
      const cut = (1 - Math.abs(Math.abs(2 * u - 1) * 2 - 1)) * 0.0315 - 0.0315
      const y = -down - cut * Math.max(0, 1 - (length - down) / 0.12)
      const open = Math.min(1, down / 0.05)
      const pipes = Math.cos(u * Math.PI * 6 + 0.4 * Math.sin(down * 4)) * (0.0062 - 0.0018 * Math.min(1, down / 0.4))
      const belly = -0.004 * Math.cos((u - 0.5) * Math.PI)
      return [(u - 0.5) * width * (0.93 + 0.07 * open), y - 0.0055, -0.0085 + pipes * open + belly]
    }, {kind: pieces.hanging + repeats}),
  }
}
/** A swag of silk caught up between two rosettes: folds that fan out from either end and sag deepest in the middle. */
function swag(width: number, detail: number) {
  const columns = 18 * detail
  const rows = 14 * detail
  const depth = Math.min(0.092, 0.05 + width * 0.12)
  return sheet(columns, rows, (column, row) => {
    const t = column / columns
    const v = row / rows
    const sag = Math.sin(t * Math.PI) ** 0.78
    const gathered = 1 - 0.8 * Math.abs(2 * t - 1) ** 3
    const fold = Math.sin(v * Math.PI * 8 - 0.7) * 0.5 + 0.5
    const y = -v * (0.0145 + depth * sag) + 0.003
    return [(t - 0.5) * width, y, 0.001 + (0.0085 * v + 0.0105 * fold * (0.35 + 0.65 * v)) * (0.25 + 0.75 * sag) * gathered]
  }, {kind: pieces.swag})
}
/** A pomegranate between two curling leaves, repeated half a step to the side in every other row, as a tone from 0 to 1. */
function pomegranate(surface: FrameSurface, q: Node<'vec2'>) {
  const cell = q.div(vec2(0.037, 0.058))
  const shifted = vec2(cell.x.add(cell.y.floor().mod(2).abs().mul(0.5)), cell.y)
  const p = shifted.fract().sub(0.5).mul(vec2(0.037, 0.058)).mul(1000)
  const fruit = vec2(p.x, p.y.sub(2)).length().sub(6.6)
  const seeds = vec2(p.x, p.y.sub(2)).length().sub(3.4).abs().sub(0.75)
  const calyx = p.x.abs().sub(2.6).max(p.y.sub(11.5).abs().sub(2.4)).max(p.y.sub(9).sub(p.x.abs().mul(1.2)).negate())
  const leafAt = vec2(p.x.abs().sub(9.5), p.y.add(6))
  const leaves = vec2(leafAt.x.mul(0.8).add(leafAt.y.mul(0.6)).div(3.1), leafAt.y.mul(0.8).sub(leafAt.x.mul(0.6)).div(9.4)).length().sub(1).mul(3.1)
  const stalk = p.x.abs().sub(0.8).max(p.y.add(13).abs().sub(8))
  const d = fruit.max(seeds.negate()).min(calyx).min(leaves).min(stalk)
  const pixel = footprintOf(surface).mul(1000)
  return insideBy(d, pixel).mul(visibleDetail(footprintOf(surface), 0.009))
}
/** The standards of a banneret, a knight who may lead men under his own. */
export default class BanneretFrame extends PortraitFrame {
  override readonly description = 'Two standards of heavy crimson damask, with pomegranates woven into the ground that only show when the light runs over them. A crowned goose is embroidered down each of them in gold thread, the swags hang in real folds between gilt rosettes, and there is bullion fringe on every hem. A slow draft moves the two banners.'
  override readonly front = 0.0185
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = 0.1495
  override readonly tint = hsl.integer(18, 88, 30)
  override readonly title = 'The banneret'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const detail = frameDetail(budget, 3)
    const x = width / 2
    const y = height / 2
    const ends = x + axis
    const count = clamp(Math.round(2 * ends / 0.38), 1, 6)
    const pitch = 2 * ends / count
    const swags: Array<Placement> = []
    const pins: Array<Placement> = []
    for (let i = 0; i <= count; i++) {
      const a = i * pitch - ends
      pins.push({position: [a, y + rod - 0.004, -0.0035]})
      if (i < count) {
        swags.push({position: [a + pitch / 2, y + rod + 0.0045, 0.0005]})
      }
    }
    const half = x + 0.1255
    const pole = turned([[0.0082, -half], [0.0082, half]], 12 * detail).rotateY(Math.PI / 2).translate(0, y + rod, -0.0045)
    const end = turned([[0.0095, -0.004], [0.0132, 0], [0.0085, 0.0045], [0.0105, 0.008], [0.0115, 0.0125], [0.0068, 0.0195], [0, 0.0235]], 10 * detail).rotateY(Math.PI / 2)
    // A rose of two rows of petals with a boss in the middle.
    const rose = sheet(20 * detail, 5 * detail, (column, row) => {
      const a = column / (20 * detail) * Math.PI * 2
      const t = row / (5 * detail)
      const petal = Math.abs(Math.cos(a * 2.5)) ** 0.5
      const r = 0.0225 * t * (0.86 + 0.14 * petal)
      return [r * Math.cos(a), r * Math.sin(a), 0.0145 - 0.0105 * t ** 2.2 - 0.0035 * Math.exp(-(((t - 0.42) / 0.12) ** 2)) + 0.0022 * petal * t]
    }, {
      pole: true,
      wrap: true,
    })
    const bracket = pipe([[0, 0.043, -0.063], [0, 0.086, -0.063], [0, 0.106, -0.05], [0, rod, -0.027], [0, rod, -0.0045]], 0.0058, 7 * detail)
    const tassel = turned([[0, -0.0465], [0.0072, -0.0455], [0.0066, -0.026], [0.0048, -0.0175], [0.0062, -0.0135], [0.0055, -0.008], [0.0022, -0.005], [0.0016, 0.001]], 9 * detail, {
      kind: pieces.tassel,
      ownUv: true,
    }).rotateX(-Math.PI / 2)
    const {length, part} = hanging(height, detail)
    const sides = [-1, 1]
    return joinFrame([
      ...sweepProfile(profile, x, y),
      [gilt, place(bracket, sides.map(s => ({position: [s * (x - 0.021), y, 0] as const})))],
      [gilt, pole],
      [gilt, place(end, sides.map(s => ({
        position: [s * half, y + rod, -0.0045] as const,
        scale: [s, 1, 1] as const,
      })))],
      [gilt, place(rose, pins)],
      [cloth, place(part, sides.map(s => ({position: [s * ends, y + rod, 0] as const})))],
      [cloth, place(swag(pitch, detail), swags)],
      // A tassel on each point of the banners.
      [cloth, place(tassel, sides.flatMap(s => [-0.0275, 0.0275].map(u => ({position: [s * ends + u, y + rod - length + 0.0405, -0.0085] as const}))))],
    ])
  }

  protected override createMaterials() {
    return [new FrameWoodMaterial({
      timber: {
        ...walnut,
        color: walnut.color.stained(hsl.integer(45, 37, 55)),
      },
      gloss: 0.5,
    }), new SatinMetalMaterial({
      ...brass,
      roughness: 0.3,
    }), new Damask]
  }
}
/** Damask for the banners and swags, the thread of the embroidery, the fringe and the tassels. */
class Damask extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      side: DoubleSide,
      envMap: frameStudio,
      envMapIntensity: 0.8,
      sheen: 0.75,
      sheenColor: hsl.integer(18, 88, 46),
      sheenRoughness: 0.4,
      alphaTest: 0.5,
      alphaToCoverage: true,
    })
    const surface = frameSurface()
    const {across: v, along: u, member, position: p} = surface
    const pixel = footprintOf(surface)
    const kind = member.sub(ornamentMember)
    const hangs = kind.greaterThan(pieces.hanging - 0.5)
    const isTassel = kind.sub(pieces.tassel).abs().lessThan(0.5)
    const repeats = kind.sub(pieces.hanging)
    // A slow draft: it starts at the pole and grows toward the hem.
    const free = isTassel.select(float(1), hangs.select(v.mul(v), float(0)))
    this.positionNode = moving(seconds => {
      const wave = seconds.mul(1.45).sub(p.y.mul(6)).add(p.x.sign().mul(1.3))
      const draft = wave.sin().add(wave.mul(1.63).sub(u.mul(3)).sin().mul(0.4))
      return p.add(vec3(draft.mul(free).mul(0.0021), 0, draft.mul(free).mul(0.0052)))
    })
    const onCloth = hangs.select(vec2(u.sub(0.5).mul(0.111), p.y), vec2(p.x, v.mul(0.105)))
    const woven = pomegranate(surface, onCloth)
    // The charge, once every repeat, between two rows of fine lines.
    const field = v.mul(repeats).add(0.04)
    const at = vec2(u.sub(0.5).mul(3.05), field.fract().sub(0.52).mul(-5.6)).toVar('bannerAt')
    const charge = inside(goose(at))
    const lozenge = inside(at.x.abs().add(at.y.abs().sub(2.35).abs().mul(0.62)).sub(0.16))
    const sideward = u.sub(0.5).abs()
    const border = line(sideward.sub(0.437), 0.013).max(line(sideward.sub(0.408), 0.0045))
    const onBanner = charge.max(lozenge).mul(v.lessThan(0.93).select(1, 0) as Float).max(border)
    // Fringe along the foot of the banners and the hem of the swags.
    const hem = hangs.select(v.sub(0.968).div(0.032), v.sub(0.86).div(0.14)).toVar('bannerHem')
    const cord = p.x.mul(hangs.select(420, 360)).toVar('bannerCord')
    const strands = cord.fract().mul(2).sub(1)
    const round = strands.mul(strands).oneMinus().max(0).sqrt()
    const isFringe = isTassel.not().and(hem.greaterThan(0))
    const braid = line(hem.add(0.12), 0.11)
    const stitched = isTassel.select(float(1), isFringe.select(float(1), hangs.select(onBanner, float(0)).max(braid)))
    const threads = mx_noise_float(vec3(p.x.mul(1500), p.y.mul(420), p.z.mul(700))).mul(visibleDetail(pixel, 0.002))
    // Satin stitch changes its direction from one part of the bird to the next.
    const satin = at.x.mul(34).add(at.y.mul(charge.mul(21))).sin().mul(0.5).add(0.5).mul(visibleDetail(pixel, 0.003))
    const ground = mix(color(hsl.integer(14, 90, 17)), color(hsl.integer(20, 90, 31)), woven.mul(0.72).add(mx_noise_float(p.mul(19)).mul(0.18)).add(0.12).clamp())
    const yarn = mix(color(hsl.integer(68, 84, 47)), color(hsl.integer(83, 90, 76)), isTassel.or(isFringe).select(round.mul(0.8).add(0.1), satin.mul(0.55).add(0.4)))
    this.colorNode = mix(ground, yarn, stitched).mul(threads.mul(0.22).add(1))
    this.metalnessNode = stitched.mul(0.55)
    this.roughnessNode = mix(woven.mul(-0.24).add(0.66), float(0.4), stitched)
    this.sheenNode = mix(color(hsl.integer(18, 88, 46)).mul(0.75), vec3(0), stitched)
    const gap = strands.abs().greaterThan(0.86).and(hem.greaterThan(0.25)).and(pixel.lessThan(0.0006))
    this.opacityNode = select(isFringe.and(gap), float(0), float(1))
    this.normalNode = heightNormal(threads.mul(0.00008).add(woven.mul(0.00005)).add(stitched.mul(0.0005)).add(isFringe.or(isTassel).select(round.mul(0.0007), satin.mul(stitched).mul(0.00018))))
  }
}
