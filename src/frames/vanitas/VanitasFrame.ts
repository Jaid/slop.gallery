import type {OrnamentPoint} from '../lib/ornaments.ts'
import type {BufferGeometry} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, time, vec2, vec3} from 'three/tsl'
import {DoubleSide, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {ball, body, creased, numbered} from '../lib/bodies.ts'
import {assembleFrame, ornamentMember, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import leanNormals from '../lib/leanNormals.ts'
import {footprintOf} from '../lib/materials/carving.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import FramePaintMaterial from '../lib/materials/FramePaintMaterial.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {block, pipe, sheet, turned} from '../lib/ornaments.ts'
import scatter from '../lib/scatter.ts'
import {anatomy, dentition, skull} from '../lib/skull.ts'
import hourglass from './hourglass.ts'
import HourglassMaterial from './HourglassMaterial.ts'

const ebony = 0
const things = 1
const sand = 2
const smoke = 3
const imageDepth = -0.062
/** Dutch and black: a rippled ogee, a flat, a rippled hollow. */
const profile = FrameProfile.from([-0.005, imageDepth])
  .line(-0.005, -0.0525)
  .arc(0.0035, -0.0485, 0.4, {steps: 6})
  .line(0.0065, -0.0515)
  .ogee(0.0245, -0.0425, {steps: 10})
  .line(0.0285, -0.0425)
  .line(0.0305, -0.0465)
  .line(0.0535, -0.0465)
  .line(0.0555, -0.0425)
  .arc(0.0805, -0.0335, -0.17, {steps: 10})
  .line(0.0835, -0.0305)
  .arc(0.0955, -0.0345, 0.42, {steps: 7})
  .line(0.0975, -0.0435)
  .line(0.0975, frameBack)
  .line(-0.005, frameBack)
/** the shelf the still life stands on */
const shelf = {
  top: 0.1325,
  front: 0.0295,
  back: -0.0885,
}
/** what the things are made of, by their kind; the skull brings 0 and 1 */
const kinds = {
  bone: 0,
  tooth: 1,
  leather: 2,
  pages: 3,
  brass: 4,
  wax: 5,
  petal: 6,
  leaf: 7,
  stone: 8,
} as const

/** Harmen Steenwijck would have known all of it by name. */
export default class VanitasFrame extends PortraitFrame {
  override readonly description = 'A Dutch frame of rippled ebony that has brought its own still life. On the shelf below the picture lie a skull on two books nobody finished, an hourglass, a tulip that has begun to drop its petals, and a candle that went out a moment ago. The wick still glows and the smoke goes up past the frame. When its sand has run out, the hourglass takes a breath, jumps and lands on its head.'
  override readonly front = 0.042
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = 0.1495
  override readonly tint = hsl.integer(40, 16, 10)
  override readonly title = 'Vanitas'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    const detail = frameDetail(budget, 3)
    const parts: Array<[number, BufferGeometry | null]> = [...sweepProfile(profile, x, y)]
    const top = -y - shelf.top
    // The shelf with a nosing, on two consoles.
    const wide = width + 0.205
    parts.push([ebony, block(wide, 0.0095, shelf.front - shelf.back).translate(0, top - 0.0047, shelf.back)])
    parts.push([ebony, block(wide - 0.012, 0.0065, shelf.front - shelf.back - 0.006).translate(0, top - 0.0127, shelf.back)])
    // Everything stands to the right or the left of the middle, scaled down on a small picture.
    const size = Math.min(1, (x + 0.09) / 0.42)
    const room = Math.min(0.5, x * 0.86)
    /** a thing at a share of the room along the shelf, `back` meters behind its middle */
    const put = (part: BufferGeometry, share: number, back: number, angle = 0, tag: readonly [number, number, number] = [0, 0, 0], material = things) => parts.push([material, numbered(place(part, [{
      position: [share * room, top, -0.0265 - back],
      angle,
      scale: size,
    }]), 1, () => tag)])
    const book = (w: number, d: number, h: number, lift: number, turn: number, tone: number, share: number) => {
      const cover = (at: number) => creased(block(w, 0.0024, d, {kind: kinds.leather}), 0.3).translate(0, lift + at, -d / 2)
      const pages = block(w - 0.005, h - 0.0048, d - 0.006, {kind: kinds.pages}).translate(0.0012, lift + h / 2, -d / 2 + 0.002)
      const spine = sheet(5 * detail, 4 * detail, (column, row) => {
        const a = (column / (5 * detail) - 0.5) * Math.PI
        return [-w / 2 - 0.0028 * Math.cos(a), lift + h / 2 + Math.sin(a) * h / 2, d * (row / (4 * detail) - 0.5)]
      }, {
        asDrawn: true,
        kind: kinds.leather,
      })
      for (const part of [cover(0.0012), cover(h - 0.0012), pages, leanNormals(spine)]) {
        put(part.rotateY(turn), share, 0, 0, [tone, h, lift])
      }
    }
    book(0.118, 0.079, 0.0195, 0, 0.12, 0, -0.42)
    book(0.103, 0.071, 0.0165, 0.0195, -0.2, 1, -0.42)
    // The skull rests on them, turned a little to the light.
    const head = 0.0905
    const seat = -0.42
    const lifted = (part: BufferGeometry) => part.rotateX(-0.12).rotateY(0.42).rotateZ(-0.06).translate(0.006, 0.0355 + head * 0.475, -0.002)
    put(lifted(leanNormals(skull(head, detail))), seat, 0, 0, [head, 0, 0])
    for (const tooth of dentition(head, detail, 2)) {
      put(lifted(leanNormals(tooth)), seat, 0, 0, [head, 0, 0])
    }
    // The candle, clear of the moulding behind it: a brass stick, a stump with runs of wax, a wick with an ember.
    const candleBack = -0.015
    const stick = turned([[0.0275, 0], [0.0285, 0.0022], [0.0245, 0.0045], [0.0105, 0.0065], [0.0058, 0.0115], [0.0092, 0.0165], [0.0055, 0.0215], [0.0052, 0.0325], [0.0115, 0.0365], [0.0145, 0.0385], [0.0145, 0.0405], [0.0088, 0.0405]], 12 * detail, {kind: kinds.brass}).rotateX(-Math.PI / 2)
    put(creased(stick), 0.17, candleBack)
    put(leanNormals(body(9 * detail, 6 * detail, (a, t) => {
      const lip = 1 + 0.08 * Math.sin(a * 3) * t
      const r = t === 0 ? 0.0078 : (t === 1 ? 0 : (0.0078 + 0.0011 * Math.sin(a * 2 + 1) * (1 - t)) * lip * (t > 0.9 ? 0.72 : 1))
      return [r * Math.sin(a), 0.0385 + 0.0445 * Math.min(1, t * 1.06) * (1 + 0.04 * Math.cos(a) * (t > 0.6 ? 1 : 0)) - (t === 1 ? 0.0035 : 0), r * Math.cos(a)]
    }, {kind: kinds.wax})), 0.17, candleBack)
    for (const [i, [a, drop]] of [[0.5, 0.024], [2.3, 0.015], [-0.9, 0.031]].entries()) {
      put(pipe([[0.0075 * Math.sin(a), 0.0795, 0.0075 * Math.cos(a)], [0.0084 * Math.sin(a), 0.0795 - drop * 0.6, 0.0084 * Math.cos(a)], [0.0086 * Math.sin(a), 0.0795 - drop, 0.0086 * Math.cos(a)], [0.0084 * Math.sin(a), 0.078 - drop, 0.0084 * Math.cos(a)]], t => (t > 0.96 ? 0.0001 : 0.0013 + 0.0011 * t), 5 * detail, {kind: kinds.wax}), 0.17, candleBack, 0, [i, 0, 0])
    }
    put(pipe([[0, 0.0785, 0], [0.0006, 0.0855, 0], [0.0021, 0.0895, 0.0004], [0.0024, 0.0898, 0.0005]], t => (t > 0.98 ? 0.0001 : 0.00085), 4 * detail, {kind: kinds.wax}), 0.17, candleBack, 0, [9, 0, 0])
    // Its smoke, in front of everything, never as high as the middle of the picture.
    const tall = Math.min(0.42, 2 * y * 0.72 - 0.06)
    parts.push([smoke, numbered(sheet(4, 14, (column, row) => [0.17 * room + (column / 4 - 0.5) * 0.085, top + 0.0885 * size + row / 14 * tall, -0.0105]), 1, () => [0.17 * room, top + 0.0885 * size, tall])])
    // The hourglass, far enough forward that its stand clears the moulding, also while it leaps.
    const high = 0.098
    const forward = 0.0285
    for (const part of hourglass(detail)) {
      put(part.scale(high, high, high).translate(0, high / 2, 0), 0.61, -forward, 0, [0.63, forward - 0.0265, high * size], sand)
    }
    // The tulip: it hangs its head over the edge, two petals have fallen.
    const stem: ReadonlyArray<OrnamentPoint> = [[0.082, 0.0035, -0.024], [0.035, 0.0055, -0.004], [-0.012, 0.0072, 0.018], [-0.042, 0.0068, 0.034]]
    put(pipe(stem, 0.0017, 5 * detail, {kind: kinds.leaf}), 0.95, -0.006)
    const petal = (open: number, turn: number, long: number) => leanNormals(sheet(4 * detail, 5 * detail, (column, row) => {
      const u = column / (4 * detail) * 2 - 1
      const t = row / (5 * detail)
      const half = long * 0.36 * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.12)) ** 0.75
      const a = turn + u * half / (long * 0.42)
      const r = long * (0.1 + 0.36 * Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.06)) + open * t * t)
      return [r * Math.sin(a), long * t * (1 - 0.18 * open), r * Math.cos(a)]
    }, {kind: kinds.petal}))
    for (let i = 0; i < 5; i++) {
      put(petal(0.05 + 0.2 * scatter(i, 1), i / 5 * Math.PI * 2 + 0.2, 0.037).rotateZ(1.62).rotateY(-0.62).translate(-0.04, 0.0135, 0.033), 0.95, -0.006, 0, [i, 0, 0])
    }
    for (const [i, [u, w, turn]] of [[-0.072, 0.0385, 0.6], [0.012, 0.0465, 2.5]].entries()) {
      put(sheet(4 * detail, 4 * detail, (column, row) => {
        const s = column / (4 * detail) * 2 - 1
        const t = row / (4 * detail)
        const half = 0.0115 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1)) ** 0.7
        const [a, b] = [s * half, (t - 0.5) * 0.034]
        return [u + a * Math.cos(turn) - b * Math.sin(turn), 0.0012 + 0.0065 * (s * s * 0.6 + (2 * t - 1) ** 2 * 0.7), w - (a * Math.sin(turn) + b * Math.cos(turn))]
      }, {kind: kinds.petal}), 0.95, -0.006, 0, [5 + i, 0, 0])
    }
    const blade = leanNormals(sheet(7 * detail, 2, (column, row) => {
      const t = column / (7 * detail)
      const v = row - 1
      const half = 0.0088 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)) ** 0.8
      return [0.052 - 0.079 * t, 0.0065 + 0.0275 * Math.sin(t * 2.5) + Math.abs(v) * half * 0.35, -0.013 + 0.03 * t + v * half]
    }, {kind: kinds.leaf}))
    put(blade, 0.95, -0.006)
    // A ring somebody took off.
    put(pipe(Array.from({length: 14 * detail + 1}, (_, i): OrnamentPoint => {
      const a = i / (14 * detail) * Math.PI * 2
      return [0.0082 * Math.cos(a), 0.0016 + 0.0004 * Math.sin(a), 0.0082 * Math.sin(a)]
    }), 0.0014, 5 * detail, {kind: kinds.brass}), -0.075, -0.0325)
    put(ball([0.0034, 0.0028, 0.0034], 6 * detail, 4 * detail, {kind: kinds.stone}).translate(0, 0.0038, 0.0085), -0.075, -0.0325)
    return assembleFrame(parts)
  }

  protected override createMaterials() {
    return [new FramePaintMaterial({
      color: hsl.integer(36, 14, 6),
      clearcoat: 0.55,
      grime: 0.25,
      roughness: 0.36,
      layers(surface) {
        // Ripples run across the two curved bands, planed one by one.
        const {along, isOrnament, reach} = surface
        const pixel = footprintOf(surface)
        const bands = reach.sub(0.0155).abs().smoothstep(0.0088, 0.0078).max(reach.sub(0.068).abs().smoothstep(0.0122, 0.0112)).mul(isOrnament.oneMinus())
        const wave = along.div(0.0062).mul(Math.PI * 2).sin().mul(0.5).add(0.5)
        return [{
          color: color(hsl.integer(36, 14, 7)).rgb,
          height: wave.mul(bands).mul(0.0011).mul(visibleDetail(pixel, 0.0062)),
          mask: float(0),
        }]
      },
    }), new Still, new HourglassMaterial, new Smoke]
  }
}
/** Bone, calfskin, paper, brass, wax and a flamed tulip. */
class Still extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.7,
      side: DoubleSide,
      clearcoatRoughness: 0.3,
    })
    const surface = frameSurface()
    const {across: v, along: u, member, position: p, reach: first} = surface
    const pixel = footprintOf(surface)
    const kind = member.sub(ornamentMember)
    const is = (id: number) => kind.sub(id).abs().lessThan(0.5)
    // The skull, whose coordinates are its own front.
    const {nose, orbit} = anatomy
    const q = vec2(u, v).div(first.max(0.01))
    const dx = q.x.abs().sub(orbit.x)
    const socket = vec2(dx.div(orbit.halfWidth), q.y.sub(orbit.y).add(dx.mul(orbit.droop)).div(orbit.halfHeight)).length()
    const w = q.y.sub(nose.y).div(nose.halfHeight)
    const nasal = vec2(q.x.div(mix(float(nose.bottom), float(nose.top), w.smoothstep(-0.6, 1))), w).length()
    const pit = is(kinds.bone).select(socket.min(nasal), float(3))
    const cloud = mx_noise_float(p.mul(46)).mul(0.5).add(0.5)
    const aged = cloud.mul(0.45).add(pit.smoothstep(1.8, 0.9).mul(0.75)).clamp()
    const bone = mix(mix(color(hsl.integer(82, 34, 84)), color(hsl.integer(66, 52, 47)), aged), color(hsl.integer(40, 40, 6)), pit.smoothstep(1, 0.7))
    // Calf and vellum.
    const grain = mx_noise_float(p.mul(380)).mul(0.5).add(0.5)
    const calf = mix(color(hsl.integer(46, 62, 20)), color(hsl.integer(54, 60, 34)), cloud)
    const vellum = mix(color(hsl.integer(80, 38, 70)), color(hsl.integer(74, 44, 55)), cloud)
    const rubbed = first.lessThan(0.5).select(calf, vellum).mul(grain.mul(0.2).add(0.88))
    const leaves = mx_noise_float(vec3(p.x.mul(14), p.y.mul(2600), p.z.mul(14))).mul(visibleDetail(pixel, 0.0009))
    const paper = mix(color(hsl.integer(78, 36, 76)), color(hsl.integer(70, 42, 58)), leaves.mul(0.7).add(cloud.mul(0.4)).clamp())
    const wick = first.greaterThan(8)
    const wax = wick.select(color(0x12_0E_0C).rgb, mix(color(hsl.integer(82, 34, 88)).rgb, color(hsl.integer(76, 46, 74)).rgb, cloud))
    // Broken tulips: white feathered with red, the reason people lost their houses.
    const side = u.sub(0.5).abs().mul(2)
    const flames = mx_noise_float(vec3(u.mul(17).add(first.mul(3)), v.mul(3.2), first)).add(side.mul(0.5)).add(v.mul(0.26)).sub(0.14)
    const petal = mix(color(hsl.integer(86, 42, 91)), color(hsl.integer(17, 88, 36)), flames.smoothstep(0.06, 0.2))
    const leaf = mix(color(hsl.integer(142, 34, 34)), color(hsl.integer(128, 38, 52)), mx_noise_float(vec3(u.mul(3), v.mul(26), 1)).mul(0.5).add(0.5))
    const isMetal = is(kinds.brass)
    const chosen = is(kinds.leather).select(rubbed, is(kinds.pages).select(paper, isMetal.select(mix(color(hsl.integer(76, 68, 60)).rgb, color(hsl.integer(82, 78, 76)).rgb, cloud), is(kinds.wax).select(wax, is(kinds.petal).select(petal, is(kinds.leaf).select(leaf, is(kinds.stone).select(color(hsl.integer(20, 96, 34)).rgb, bone)))))))
    this.colorNode = chosen
    const ember = mx_noise_float(vec2(time.mul(0.9), 3)).mul(0.4).add(0.75)
    this.emissiveNode = is(kinds.wax).and(wick).select(color(0xFF_4A_08).mul(u.smoothstep(0.0088, 0.0115)).mul(ember).mul(5), vec3(0))
    this.metalnessNode = isMetal.select(float(0.9), float(0))
    this.roughnessNode = isMetal.select(float(0.32), is(kinds.leather).select(float(0.52), is(kinds.stone).select(float(0.08), float(0.62))))
    this.clearcoatNode = is(kinds.leather).select(float(0.3), is(kinds.stone).select(float(1), float(0.08)))
    this.normalNode = heightNormal(is(kinds.leather).select(grain.mul(0.00025), is(kinds.pages).select(leaves.mul(0.0003), cloud.mul(0.0005))))
  }
}
/** What rises from the wick. */
class Smoke extends MeshBasicNodeMaterial {
  constructor() {
    super({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    })
    const {cavity: low, openingHalf: tall, position: p, reach: first} = frameSurface()
    // One thread that goes straight up and then does not know where to go.
    const v = p.y.sub(low).div(tall).toVar('smokeRise')
    const loose = v.smoothstep(0.12, 0.9)
    const sway = mx_noise_float(vec3(v.mul(4.2).sub(time.mul(0.42)), 1.7, time.mul(0.07))).mul(0.027).add(mx_noise_float(vec3(v.mul(11).sub(time.mul(0.8)), 6.1, 2)).mul(0.0095)).mul(loose)
    const x = p.x.sub(first).sub(sway)
    const wide = loose.mul(0.0085).add(0.0011)
    const curl = mx_noise_float(vec3(x.mul(150), v.mul(13).sub(time.mul(0.75)), 4)).mul(0.5).add(0.5)
    const thread = x.div(wide).pow2().negate().exp().mul(0.55)
    const second = x.add(loose.mul(0.0085)).div(wide.mul(0.5)).pow2().negate().exp().mul(0.35).mul(loose)
    const pulse = mx_noise_float(vec2(v.mul(3).sub(time.mul(0.5)), 8)).mul(0.4).add(0.85)
    const smokes = thread.add(second).mul(mix(float(1), curl.mul(1.4), loose)).mul(v.smoothstep(1, 0.35)).mul(v.smoothstep(0, 0.02)).mul(pulse).mul(0.62)
    this.colorNode = color(hsl.integer(240, 8, 78))
    this.opacityNode = smokes.clamp()
  }
}
