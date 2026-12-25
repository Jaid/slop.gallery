import type {SnowflakeDesign} from '#src/lib/materials/snowflake.ts'
import type {Placement} from '../lib/frameGeometry.ts'
import type {LoopPoint} from '../lib/loopSweep.ts'
import type {PlanePoint, RestingSurface} from '../lib/ornaments.ts'
import type {BufferGeometry, Node} from 'three/webgpu'

import {clamp, DEGREES_TO_RADIANS as degree} from 'math'
import hsl from 'okhsl'
import {array, color, float, mix, mx_noise_float, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'
import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'
import {snowflakeShape} from '#src/lib/materials/snowflake.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {ball, body, creased, numbered} from '../lib/bodies.ts'
import {assembleFrame, middles, ornamentMember, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import leanNormals from '../lib/leanNormals.ts'
import {loopSweep, winding} from '../lib/loopSweep.ts'
import {baked, lebkuchenDough, royalIcing, sugared} from '../lib/materials/bakery.ts'
import {fittedPeriod, frameSurface} from '../lib/materials/frameAttributes.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {dome, relief, smoothPath, spiralPath, tube} from '../lib/ornaments.ts'

const dough = 0
const icing = 1
const candy = 2
const imageDepth = -0.058
const face = -0.0325
const profile = FrameProfile.from([-0.005, imageDepth])
  .line(-0.005, -0.0505)
  .line(0.002, -0.0505)
  .line(0.004, -0.0885)
  .line(0.1, -0.0885)
  .line(0.1, frameBack)
  .line(-0.005, frameBack)
/** how many scallops the cutter left along a side; the piping follows them, in the shader, too */
const scallops = (half: number) => clamp(Math.round(2 * (half + 0.12) / 0.082), 3, 15)
const edgeOf = (half: number, share: number) => 0.1175 + 0.0125 * Math.abs(Math.sin(share * scallops(half) * Math.PI)) ** 0.75
/** The kinds of things on the cookie: on the dough the man and the heart, in icing the piping, in candy the drops, almonds, cherries and buttons. */
const kinds = {
  man: 1,
  heart: 2,
  drop: 0,
  almond: 1,
  cherry: 2,
  button: 3,
} as const
const on: RestingSurface = () => face
/** half a gingerbread man one unit tall, counterclockwise from beside his crown to between his legs, the head, the hand and the foot drawn with a compass */
const manSide: ReadonlyArray<PlanePoint> = [
  ...spiralPath([0, 0.32], 90 * degree, 206 * degree, 0.183, 0.183, 6).slice(1),
  [-0.1, 0.19],
  [-0.27, 0.2],
  ...spiralPath([-0.383, 0.092], 98 * degree, 278 * degree, 0.09, 0.09, 9),
  [-0.17, 0.03],
  [-0.17, -0.1],
  ...spiralPath([-0.183, -0.397], 157 * degree, 341 * degree, 0.103, 0.103, 10),
  [-0.04, -0.3],
]
/** all of him, from his crown round */
const man: ReadonlyArray<PlanePoint> = [[0, 0.503], ...manSide, [0, -0.2], ...manSide.toReversed().map(([u, v]) => [-u, v] as const)]
/** a heart one unit wide */
const heart: ReadonlyArray<PlanePoint> = Array.from({length: 26}, (_, i) => {
  const a = i / 26 * Math.PI * 2 + Math.PI / 2
  const t = a - Math.PI / 2
  return [-0.5 * Math.sin(t) ** 3, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 32 + 0.04]
})
const drops = [hsl.integer(25, 96, 48), hsl.integer(145, 88, 48), hsl.integer(92, 98, 80), hsl.integer(350, 82, 52), hsl.integer(56, 98, 65)]
/** a snowflake as an icing bag can draw one: few lines, all of them thick */
const pipedFlake: SnowflakeDesign = {
  arm: 0.105,
  branches: [[0.44, 0.34]],
  plate: 0.17,
  tip: 0.15,
}
/** How far a point lies from the nearest of `count` dots set evenly on a circle, the first straight up. */
function rosette(p: Node<'vec2'>, count: number, radius: number) {
  const step = Math.PI * 2 / count
  const a = p.x.atan(p.y).div(step).fract().sub(0.5).mul(step)
  return vec2(a.sin(), a.cos()).mul(p.length()).sub(vec2(0, radius)).length()
}

/** Gingerbread with everything on it. */
export default class LebkuchenFrame extends PortraitFrame {
  override readonly description = 'Gingerbread, and nobody was stingy. A thick, golden slab with a scalloped edge, icing piped in real cords from one sugared gumdrop to the next, and a flower of blanched almonds round a candied cherry on every corner. A gingerbread man with a bow tie stands over the picture. Under it hangs a fairground heart with a snowflake piped on it.'
  override readonly front = -0.0155
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = 0.1465
  override readonly tint = hsl.integer(60, 68, 46)
  override readonly title = 'Lebkuchen'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    const detail = frameDetail(budget, 3)
    const halves = [x, y, x, y]
    const slab = loopSweep(x, y, (t, member, share): Array<LoopPoint> => {
      const edge = edgeOf(halves[member], share)
      const rise = face + 0.0022 * winding(t, 3, 5)
      return [
        [-0.0035, -0.0545, 0],
        [0.0005, rise - 0.0085, -0.6],
        [0.0085, rise, -0.35],
        [edge - 0.0145, rise + 0.0003, -0.3],
        [edge - 0.0035, rise - 0.0095, -0.8],
        [edge, -0.0605, -0.5],
        [edge - 0.0055, -0.0945, 0],
      ]
    }, {
      crease: 1.1,
      piece: 0.021 / detail,
      most: 56 * detail,
    })
    const parts: Array<[number, BufferGeometry | null]> = [...sweepProfile(profile, x, y), [dough, slab]]
    const seats = middles(x, y, 0, 0)
    const spots: Array<Placement> = []
    const cord = (path: ReadonlyArray<PlanePoint>, radius: number) => leanNormals(tube(path, () => radius, on, {
      sides: 2 * detail,
      flatten: 1.05,
    }))
    for (const [member, seat] of seats.entries()) {
      const half = halves[member]
      const at = (part: BufferGeometry) => place(part, [seat])
      // An even number of swags, so a drop hangs in the middle of every side but where the man or the heart is.
      const count = 2 * clamp(Math.round(half / 0.15), 1, 4)
      const run = half + 0.022
      const path: Array<PlanePoint> = []
      const steps = 8 * detail
      for (let i = 0; i < count; i++) {
        for (let k = 0; k <= steps; k++) {
          if (i && !k) {
            continue
          }
          const s = k / steps
          path.push([((i + s) / count * 2 - 1) * run, 0.0785 - 0.0335 * (1 - (2 * s - 1) ** 2)])
        }
        spots.push({
          position: [((i + 0) / count * 2 - 1) * run, 0.0785, 0],
          angle: member,
        })
        if (i === count - 1) {
          spots.push({
            position: [run, 0.0785, 0],
            angle: member,
          })
        }
      }
      parts.push([icing, at(cord(path, 0.0034))])
    }
    // The drops themselves, but not under the man, the heart or the almonds.
    const free = spots.flatMap(({angle: member = 0, position: [u, r]}, i) => {
      const seat = seats[member]
      const half = halves[member]
      if (member % 2 === 0 && Math.abs(u) < 0.045 || Math.abs(u) > half - 0.012) {
        return []
      }
      const [c, s] = [Math.cos(seat.angle!), Math.sin(seat.angle!)]
      return {
        seed: i,
        position: [seat.position[0] + u * c - r * s, seat.position[1] + u * s + r * c, face - 0.0006] as const,
      }
    })
    if (free.length) {
      parts.push([candy, numbered(place(dome(0.0118, 0.0135, {
        segments: 8 * detail,
        rings: 3 * detail,
        kind: kinds.drop,
      }), free.map(({position}) => ({position}))), free.length, i => [free[i].seed, 0, 0])])
    }
    const almond = body(6 * detail, 4 * detail, (a, t) => {
      const r = t === 0 || t === 1 ? 0 : 0.0088 * Math.sin(Math.PI * t ** 0.8) ** 0.75
      return [r * Math.sin(a), 0.0095 + 0.0265 * t, 0.62 * r * Math.cos(a)]
    }, {kind: kinds.almond})
    const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([sx, sy]) => [sx * (x + 0.063), sy * (y + 0.063)] as const)
    const petals = corners.flatMap(([px, py]) => Array.from({length: 6}, (_, i): Placement => ({
      position: [px, py, face + 0.0025],
      angle: i / 6 * Math.PI * 2 + 0.3,
    })))
    parts.push([candy, place(almond, petals)])
    parts.push([candy, place(ball([0.0105, 0.0105, 0.0098], 8 * detail, 5 * detail, {kind: kinds.cherry}), corners.map(([px, py]) => ({position: [px, py, face + 0.0065] as const})))])
    const tall = Math.min(0.1125, x * 0.9)
    // The rim shades round his head, hands and feet, and stays crisp toward his front.
    const figure = creased(relief(smoothPath([...man, man[0]], detail).slice(0, -1).map(([u, v]) => [u * tall, v * tall] as const), 0.0075, {
      bevel: 0.0032,
      bevelSegments: 2 * detail,
      kind: kinds.man,
    }), 0.37).translate(0, y + 0.0725, face - 0.002)
    parts.push([dough, numbered(figure, 1, () => [tall, -0.15, 0])])
    const front = face + 0.0082
    parts.push([candy, numbered(place(dome(0.032 * tall + 0.0004, 0.0024, {
      segments: 9 * detail,
      rings: 2 * detail,
      kind: kinds.button,
    }), [0.075, -0.02, -0.11].map(v => ({position: [0, y + 0.0725 + v * tall, front] as const}))), 3, i => [i, 0, 0])])
    const broad = Math.min(0.128, x * 1.2)
    const plate = relief(heart.map(([u, v]) => [u * broad, v * broad] as const), 0.0075, {
      bevel: 0.0034,
      bevelSegments: 2 * detail,
      kind: kinds.heart,
    }).translate(0, -y - 0.0715, face - 0.002)
    parts.push([dough, numbered(plate, 1, () => [broad, -0.15, 0])])
    return assembleFrame(parts)
  }

  protected override createMaterials() {
    return [new Gingerbread, new Piping, new Sweets]
  }
}
/** The slab, the man with his face and the heart with its snowflake. */
class Gingerbread extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.5,
      clearcoat: 0.35,
      clearcoatRoughness: 0.38,
      roughness: 0.6,
    })
    const surface = frameSurface()
    const {along, across, halfLength, isOrnament, member, openingHalf, reach, reach: size} = surface
    const kind = member.sub(ornamentMember)
    const isMan = kind.sub(kinds.man).abs().lessThan(0.5)
    const isHeart = kind.sub(kinds.heart).abs().lessThan(0.5)
    const own = baked(surface, lebkuchenDough, isOrnament.mul(0.1))
    const white = royalIcing(surface)
    const px = own.pixel.div(size.max(0.001))
    // His own height is one.
    const q = along.div(size.max(0.001)).toVar('manX')
    const v = across.div(size.max(0.001)).toVar('manY')
    const eyes = q.abs().sub(0.068).pow2().add(v.sub(0.36).pow2()).sqrt().sub(0.024)
    const smile = q.pow2().add(v.sub(0.36).pow2()).sqrt().sub(0.115).abs().sub(0.013).max(v.sub(0.312))
    const squiggle = (at: Node<'float'>, from: Node<'float'>, long: number) => from.sub(at.mul(Math.PI * 2 / 0.055).sin().mul(0.0155)).abs().sub(0.0125).max(at.abs().sub(long))
    const cuffs = squiggle(v.sub(0.09), q.abs().sub(0.365), 0.09)
    const hems = squiggle(q.abs().sub(0.19), v.add(0.375), 0.085)
    const tie = v.sub(0.17).abs().sub(q.abs().mul(0.55).add(0.012)).max(q.abs().sub(0.095))
    const onMan = insideBy(eyes.min(smile).min(cuffs).min(hems), px)
    const bow = insideBy(tie, px)
    // The heart: a scalloped border round a snowflake, which stands on one of its arms.
    const flake = vec2(v.sub(0.012), q).div(0.262)
    const crystal = insideBy(snowflakeShape(flake, pipedFlake).inside.negate(), px.div(0.262))
    const berries = insideBy(rosette(flake.yx, 6, 0.6).sub(0.095), px.div(0.262))
    // How near the rim: the outline shrunk toward its middle.
    const t = q.mul(2).abs()
    const top = t.sub(0.5).pow2().oneMinus().max(0).sqrt().mul(0.2).add(0.235)
    const foot = t.oneMinus().max(0).pow(0.72).mul(-0.545).add(0.08)
    const rim = top.sub(v).min(v.sub(foot)).min(float(0.5).sub(q.abs()).mul(1.4))
    const beads = rim.sub(0.052).sub(q.mul(52).sin().mul(v.mul(52).cos()).mul(0.011)).abs().sub(0.0135)
    const border = insideBy(beads, px)
    const iced = isMan.select(onMan, isHeart.select(crystal.max(border), float(0))).mul(surface.position.z.smoothstep(face + 0.0045, face + 0.0062)).toVar('gingerIced')
    // On the slab itself: shells by the picture and a cord that follows the cutter, both piped with a star tip.
    const cuts = openingHalf.add(0.12).mul(2).div(0.082).round().clamp(3, 15)
    const share = along.div(halfLength).mul(0.5).add(0.5)
    const wave = share.mul(cuts).mul(Math.PI).sin().abs()
    const edge = wave.max(0.0001).pow(0.75).mul(0.0125).add(0.1175 - 0.0185)
    const slope = float(1).sub(wave.mul(wave)).max(0).sqrt().mul(cuts).mul(0.0098 * Math.PI / 2).div(halfLength)
    const cordAt = reach.sub(edge).abs().div(slope.mul(slope).add(1).sqrt()).toVar('cordAt')
    const period = fittedPeriod(openingHalf, 0.0128, 0.0165, true)
    const shell = along.div(period).fract()
    const puff = shell.pow(0.6).mul(shell.oneMinus().smoothstep(0, 0.24)).mul(1.7)
    const shellAt = reach.sub(0.0165).abs().sub(puff.mul(0.0027).add(0.0016))
    const onTop = surface.position.z.greaterThan(face - 0.006).and(isOrnament.lessThan(0.5)).select(float(1), float(0))
    const cord = insideBy(cordAt.sub(0.0031), own.pixel).mul(onTop)
    const shells = insideBy(shellAt, own.pixel).mul(onTop)
    const mound = cordAt.div(0.0031).pow2().oneMinus().max(0).sqrt().mul(0.0024).mul(cord).add(shellAt.negate().div(0.0043).clamp().sqrt().mul(0.0032).mul(shells))
    const ridges = along.mul(900).add(reach.mul(500)).sin().mul(0.00016)
    const red = isMan.select(bow, isHeart.select(berries, float(0))).mul(surface.position.z.smoothstep(face + 0.0045, face + 0.0062))
    const piped = iced.max(cord).max(shells)
    this.colorNode = mix(mix(own.color, white.color, piped), color(christmasColors.red), red)
    this.roughnessNode = mix(float(0.58), float(0.36), piped.max(red))
    this.normalNode = heightNormal(own.height.mul(piped.oneMinus()).add(iced.max(red).mul(0.0013)).add(mound.add(ridges.mul(cord.max(shells))).mul(visibleDetail(own.pixel, 0.006))))
  }
}
class Piping extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.6,
      clearcoat: 0.3,
      clearcoatRoughness: 0.35,
      roughness: 0.42,
      sheen: 0.2,
    })
    const surface = frameSurface()
    const white = royalIcing(surface)
    // The star tip leaves ridges that lean with the hand.
    const ridges = surface.position.x.add(surface.position.y).mul(620).add(surface.across.mul(9)).sin().mul(0.5).add(0.5)
    this.colorNode = white.color.mul(ridges.mul(0.07).add(0.95))
    this.normalNode = heightNormal(white.height.add(ridges.mul(0.00024)))
  }
}
/** Gumdrops rolled in sugar, almonds, cherries glazed until they shine, and buttons of hard candy. */
class Sweets extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.9,
      clearcoatRoughness: 0.12,
    })
    const surface = frameSurface()
    const {member, position: p, reach} = surface
    // Nvidia can interpolate a whole number a hair too low.
    const seed = reach.round()
    const is = (id: number) => member.sub(ornamentMember + id).abs().lessThan(0.5)
    const palette = array(drops.map(tone => color(tone).rgb))
    const tone = palette.element(seed.mod(drops.length).toInt())
    const drop = sugared(surface, tone)
    const streak = mx_noise_float(p.mul(170)).mul(0.5).add(0.5)
    const almond = mix(color(hsl.integer(74, 62, 72)), color(hsl.integer(84, 50, 90)), streak)
    const cherry = mix(color(hsl.integer(20, 96, 24)), color(hsl.integer(26, 98, 42)), streak)
    const button = seed.mod(2).lessThan(0.5).select(color(christmasColors.green).rgb, color(christmasColors.red).rgb)
    this.colorNode = is(kinds.drop).select(drop.color, is(kinds.almond).select(almond, is(kinds.cherry).select(cherry, button)))
    this.emissiveNode = is(kinds.drop).select(tone.mul(0.05), is(kinds.cherry).select(cherry.mul(0.06), vec3(0)))
    this.roughnessNode = is(kinds.drop).select(mix(float(0.55), float(0.2), drop.grain), is(kinds.almond).select(float(0.5), float(0.16)))
    this.clearcoatNode = is(kinds.cherry).or(is(kinds.button)).select(float(1), float(0.1))
    this.normalNode = heightNormal(is(kinds.drop).select(drop.height, is(kinds.almond).select(streak.mul(0.0003), float(0))))
  }
}
