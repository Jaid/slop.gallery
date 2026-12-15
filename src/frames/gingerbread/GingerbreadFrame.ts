import type {Placement} from '../lib/frameGeometry.ts'
import type {FrameSurface} from '../lib/materials/frameAttributes.ts'
import type {OrnamentPoint, PlanePoint} from '../lib/ornaments.ts'
import type {BufferGeometry, Node} from 'three/webgpu'

import hsl from 'okhsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {array, color, float, hash, max, min, mix, mx_noise_float, mx_worley_noise_float, normalLocal, select, smoothstep, uv, vec2} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'
import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import {circle, unite} from '#src/lib/materials/sdf.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, ornamentMember, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {band, footprintOf} from '../lib/materials/carving.ts'
import {fittedPeriod, frameSurface} from '../lib/materials/frameAttributes.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {dome, pipe, relief, smoothPath} from '../lib/ornaments.ts'

type Float = Node<'float'>

const imageDepth = -0.052
const cookie = 0
const icing = 1
const candy = 2
/** the cookie’s flat top */
const face = -0.036
/** the piped borders, out past the opening */
const piping = {
  inner: [0.009, 0.017],
  outer: [0.094, 0.102],
  height: 0.0042,
}
/** a slab of gingerbread rounded at its edges, a piped bead of icing along its sight edge and another along its outer edge */
const profile = FrameProfile.from([-0.004, imageDepth], cookie)
  .line(-0.004, -0.045)
  // A quarter round, rising straight from the sight edge and meeting the face level, so it never leans out over the image.
  .arc(0.005, face, Math.SQRT1_2 - 0.5, {steps: 6})
  .line(piping.inner[0], face)
  .arc(piping.inner[1], face, 0.5, {
    steps: 8,
    material: icing,
  })
  .line(piping.outer[0], face, {material: cookie})
  .arc(piping.outer[1], face, 0.5, {
    steps: 8,
    material: icing,
  })
  .line(0.105, face, {material: cookie})
  .arc(0.116, -0.049, 0.34, {steps: 6})
  .line(0.116, frameBack)
  .line(-0.004, frameBack)
/** the gumdrops along the middle of the face: how far out, about how far apart, at most how many round the frame, which spreads them wider round a large work, and how large */
const gumdrops = {
  reach: 0.055,
  period: 0.105,
  most: 72,
  radius: 0.0088,
  height: 0.0092,
}
/** About how far apart the gumdrops lie round an opening of `halfWidth` × `halfHeight`: their own spacing, or wider where more would not fit, the same in the shader. */
const gumdropPeriod = (halfWidth: number, halfHeight: number) => Math.max(gumdrops.period, (halfWidth + halfHeight + 2 * gumdrops.reach) * 4 / gumdrops.most)
/** the colors the gumdrops come in, sugared */
const gumdropColors = [hsl.integer(25, 95, 52), hsl.integer(140, 80, 52), hsl.integer(95, 95, 78), hsl.integer(330, 70, 52), hsl.integer(55, 95, 66), hsl.integer(260, 60, 48)]
/** the candy canes crossed over every corner: where they cross, out past the opening along both members, how far each leans off the diagonal, how long its shaft is either side of the crossing, how thick it is and how tight its hook */
const canes = {
  cross: 0.045,
  lean: 0.45,
  back: 0.062,
  forward: 0.03,
  radius: 0.0056,
  hook: 0.012,
}
/** the gingerbread man on top, as tall as `height` */
const man = {
  height: 0.07,
  reach: 0.055,
  depth: 0.0042,
  bevel: 0.0016,
}
/** a gingerbread man’s outline, his middle at the origin, counterclockwise from his crown, in meters for a man 1 m tall */
const manOutline: ReadonlyArray<PlanePoint> = [[0, 0.5], [-0.12, 0.47], [-0.17, 0.38], [-0.14, 0.27], [-0.08, 0.22], [-0.3, 0.2], [-0.42, 0.13], [-0.4, 0.04], [-0.28, 0.04], [-0.13, 0.06], [-0.14, -0.1], [-0.25, -0.36], [-0.25, -0.47], [-0.14, -0.5], [-0.06, -0.34], [0, -0.2], [0.06, -0.34], [0.14, -0.5], [0.25, -0.47], [0.25, -0.36], [0.14, -0.1], [0.13, 0.06], [0.28, 0.04], [0.4, 0.04], [0.42, 0.13], [0.3, 0.2], [0.08, 0.22], [0.14, 0.27], [0.17, 0.38], [0.12, 0.47]]
/** The ornaments’ kinds: the gumdrops, the canes and the man. */
const kinds = {
  gumdrop: 1,
  cane: 2,
  man: 3,
} as const
/** The two candy canes crossed over the top right corner, in the corner’s own space, each a shaft from behind the crossing out past it, curling into its hook away from the other, the second lifted over the first where they cross. */
function canePaths(detail: number): Array<Array<OrnamentPoint>> {
  const rest = face + canes.radius + 0.0006
  return [1, -1].map(side => {
    const angle = Math.PI / 4 + side * canes.lean
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
    const [cx, cy] = [canes.cross, canes.cross]
    const shaft: Array<PlanePoint> = [[cx - dx * canes.back, cy - dy * canes.back], [cx, cy], [cx + dx * canes.forward, cy + dy * canes.forward]]
    // The hook turns away from the other cane: a half circle and a little more.
    const [nx, ny] = [-dy * side, dx * side]
    const [hx, hy] = [cx + dx * canes.forward + nx * canes.hook, cy + dy * canes.forward + ny * canes.hook]
    const start = Math.atan2(-ny, -nx)
    const hookSteps = 8 * detail
    const hook = Array.from({length: hookSteps}, (_, step): PlanePoint => {
      const turn = start + side * (step + 1) / hookSteps * Math.PI * 1.15
      return [hx + Math.cos(turn) * canes.hook, hy + Math.sin(turn) * canes.hook]
    })
    const straight = smoothPath(shaft, 3 * detail)
    return [...straight, ...hook].map(([x, y]): OrnamentPoint => {
      // The second cane rises over the first where they cross.
      const lift = side < 0 ? canes.radius * 1.9 * Math.exp(-((Math.hypot(x - cx, y - cy) / 0.016) ** 2)) : 0
      return [x, y, rest + lift]
    })
  })
}
/** Where the gumdrops sit, along every member at the fitted spacing, none on the miters, where the canes lie, nor under the man. */
function gumdropSpots(halfWidth: number, halfHeight: number): Array<Placement> {
  const out = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const
  const run = [[1, 0], [0, -1], [-1, 0], [0, 1]] as const
  return out.flatMap(([ox, oy], member) => {
    const half = (member % 2 === 0 ? halfWidth : halfHeight) + gumdrops.reach
    const count = Math.max(1, Math.round(half / gumdropPeriod(halfWidth, halfHeight)))
    const step = half / count
    const distance = (member % 2 === 0 ? halfHeight : halfWidth) + gumdrops.reach
    return Array.from({length: count * 2 - 1}, (_, index) => index - count + 1).filter(k => !(member === 0 && k === 0)).map(k => ({
      position: [ox * distance + run[member][0] * k * step, oy * distance + run[member][1] * k * step, face] as const,
    }))
  })
}
/** The icing piped on the members: swags from gumdrop to gumdrop, sagging toward the work, a dot hanging under each and a row of tiny dots along the outer piping. */
function memberIcing(surface: FrameSurface, edge: Float) {
  // As the gumdrops are spaced: a whole number of periods from the member’s middle to its miter.
  const {opening} = surface
  const spacing = max(float(gumdrops.period), opening.x.add(opening.y).add(2 * gumdrops.reach).mul(4 / gumdrops.most))
  const length = surface.openingHalf.add(gumdrops.reach)
  const period = length.div(length.div(spacing).round().max(1))
  const t = surface.along.div(period).fract()
  const sag = 0.016
  const line = float(gumdrops.reach).sub(t.mul(Math.PI).sin().mul(sag))
  const slope = t.mul(Math.PI).cos().mul(sag * Math.PI).div(period)
  const swag = surface.reach.sub(line).abs().div(slope.mul(slope).add(1).sqrt()).sub(0.0011)
  // clear of the gumdrops themselves
  const fromDrop = min(t, t.oneMinus()).mul(period)
  const onSwag = smoothstep(edge, edge.negate(), swag).mul(fromDrop.smoothstep(gumdrops.radius * 0.9, gumdrops.radius * 1.3))
  const dot = smoothstep(edge, edge.negate(), vec2(t.sub(0.5).mul(period), surface.reach.sub(gumdrops.reach - sag - 0.0075)).length().sub(0.0022))
  const dotPeriod = fittedPeriod(surface.openingHalf, 0.009, 0.085)
  const lace = smoothstep(edge, edge.negate(), vec2(surface.along.div(dotPeriod).add(0.5).fract().sub(0.5).mul(dotPeriod), surface.reach.sub(0.0855)).length().sub(0.0012))
  const onFace = surface.isOrnament.lessThan(0.5).and(surface.position.z.greaterThan(face - 0.0005)).select(float(1), float(0))
  return max(max(onSwag, dot), lace).mul(onFace)
}
/** The man’s icing, in his own space, as tall as {@link man}’s height: two eyes, a smile, three buttons, squiggles round his wrists and ankles. */
function manIcing(surface: FrameSurface, edge: Float) {
  const q = surface.plane.div(man.height)
  const stroke = 0.012
  const eyes = unite(circle(q, [-0.06, 0.36], 0.024), circle(q, [0.06, 0.36], 0.024))
  const smileOffset = q.sub(vec2(0, 0.35))
  const smile = smileOffset.length().sub(0.075).abs().sub(stroke).max(smileOffset.y.add(0.025))
  const buttons = unite(circle(q, [0, 0.12], 0.032), circle(q, [0, 0.01], 0.032), circle(q, [0, -0.1], 0.032))
  const squiggle = (center: readonly [number, number], vertical: boolean, length: number) => {
    const local = q.sub(vec2(...center))
    const [along, across] = vertical ? [local.y, local.x] : [local.x, local.y]
    const wave = along.mul(Math.PI * 2 / 0.05).sin().mul(0.022)
    return across.sub(wave).abs().sub(stroke).max(along.abs().sub(length))
  }
  const cuffs = unite(squiggle([-0.31, 0.09], true, 0.065), squiggle([0.31, 0.09], true, 0.065), squiggle([-0.19, -0.37], false, 0.07), squiggle([0.19, -0.37], false, 0.07))
  const onTop = surface.position.z.greaterThan(face + man.depth).select(float(1), float(0))
  return smoothstep(edge.div(man.height), edge.negate().div(man.height), unite(eyes, smile, buttons, cuffs)).mul(onTop)
}
/** A gingerbread frame: a slab of gingerbread piped with royal icing, gumdrops along it, candy canes crossed over every corner and a gingerbread man on top. */
export default class GingerbreadFrame extends PortraitFrame {
  override readonly description = 'Baked for Christmas: a thick slab of gingerbread round the work, browned at its edges, glazed and flecked with spice, piped with royal icing in a bead of shells along both edges, swags hanging from gumdrop to gumdrop all round, a row of lace dots outside them, two candy canes striped red, white and green crossed over every corner and a gingerbread man in the middle of the top, iced with eyes, a smile, three buttons and squiggles at his wrists and ankles.'
  override readonly front = face + Math.max(canes.radius * 2 + 0.0006 + canes.radius * 1.9, gumdrops.height, man.depth + man.bevel)
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(55, 60, 42)
  override readonly title = 'Gingerbread'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    const drop = dome(gumdrops.radius, gumdrops.height, {
      segments: 10 * detail,
      rings: 3 * detail,
      kind: kinds.gumdrop,
    })
    const caneParts: Array<BufferGeometry> = []
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const) {
      for (const path of canePaths(detail)) {
        // The top right corner’s canes, mirrored to each corner, the hooks curling the other way where mirrored once.
        const mirrored = path.map(([x, y, z]): OrnamentPoint => [sx * (halfWidth + x), sy * (halfHeight + y), z])
        caneParts.push(pipe(mirrored, t => canes.radius * Math.min(1, Math.sqrt(t / 0.02), Math.sqrt((1 - t) / 0.01)), 8 * detail, {kind: kinds.cane}))
      }
    }
    const figure = relief(smoothPath([...manOutline, manOutline[0]], 2 * detail).slice(0, -1).map(([x, y]) => [x * man.height, y * man.height] as const), man.depth, {
      bevel: man.bevel,
      kind: kinds.man,
    })
    const canesGeometry = mergeGeometries(caneParts)
    for (const part of caneParts) {
      part.dispose()
    }
    return assembleFrame([
      ...sweepProfile(profile, halfWidth, halfHeight),
      [candy, place(drop, gumdropSpots(halfWidth, halfHeight))],
      [candy, canesGeometry],
      [cookie, place(figure, [{position: [0, halfHeight + man.reach, face]}])],
    ])
  }

  protected override createMaterials() {
    return [
      new GingerbreadMaterial,
      new IcingMaterial,
      new CandyMaterial,
    ]
  }
}
/**
 * Gingerbread: golden brown and browned darker at its edges, glazed with egg, flecked with spice and pocked with tiny bubbles, a little cracked, dusted with sugar where it faces up. Icing is piped over it: swags hanging from gumdrop to gumdrop with a dot under every one, and the man gets his eyes, smile, buttons and the squiggles round his wrists and ankles.
 */
class GingerbreadMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.55,
      envMap: frameStudio,
      envMapIntensity: 0.45,
      clearcoat: 0.25,
      clearcoatRoughness: 0.3,
    })
    const surface = frameSurface()
    const p = surface.position
    const footprint = footprintOf(surface).toVar('gingerFootprint')
    const edge = footprint.max(0.00003)
    const isMan = surface.member.round().equal(ornamentMember + kinds.man)
    const browned = surface.cavity.mul(-1).smoothstep(0.1, 0.7).max(isMan.select(surface.position.z.sub(face).div(man.depth + man.bevel).oneMinus().smoothstep(0.3, 1), float(0)))
    const crumb = mx_noise_float(p.mul(180)).mul(0.5).add(0.5)
    const dough = mix(color(hsl.integer(60, 62, 46)), color(hsl.integer(56, 64, 40)), crumb)
    const baked = mix(dough, color(hsl.integer(46, 64, 24)), browned.mul(0.75))
    const spice = mx_worley_noise_float(p.mul(1300)).smoothstep(0.12, 0.02).mul(visibleDetail(footprint, 0.0008))
    const bubbles = mx_worley_noise_float(p.mul(420).add(3.3)).smoothstep(0.1, 0.03).mul(visibleDetail(footprint, 0.0015))
    const cracks = mx_worley_noise_float(p.mul(90).add(7.7)).smoothstep(0.05, 0.015).mul(mx_noise_float(p.mul(30)).smoothstep(0.2, 0.5)).mul(visibleDetail(footprint, 0.002))
    const sugar = normalLocal.y.smoothstep(0.35, 0.8).mul(mx_noise_float(p.mul(2400)).smoothstep(0.4, 0.7)).mul(visibleDetail(footprint, 0.0006))
    const icingLines = select(isMan, manIcing(surface, edge), memberIcing(surface, edge)).toVar('gingerIcing')
    const cookieColor = mix(mix(baked.mul(float(1).sub(spice.mul(0.6)).sub(bubbles.mul(0.3)).sub(cracks.mul(0.35))), color(hsl.integer(90, 20, 94)), sugar.mul(0.7)), color(hsl.integer(240, 8, 97)), icingLines)
    this.colorNode = cookieColor
    this.roughnessNode = mix(float(0.55).add(bubbles.mul(0.2)), float(0.3), icingLines)
    this.clearcoatNode = mix(float(0.25), float(0.6), icingLines)
    this.normalNode = heightNormal(icingLines.mul(0.0011).sub(bubbles.mul(0.00015)).sub(cracks.mul(0.0002)).add(crumb.mul(0.00003)))
  }
}
/** Royal icing piped in a bead of shells along the sight edge and the outer edge, white and glossy. */
class IcingMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.3,
      envMap: frameStudio,
      envMapIntensity: 0.6,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
      sheen: 0.3,
    })
    const surface = frameSurface()
    const footprint = footprintOf(surface)
    const period = fittedPeriod(surface.openingHalf, 0.0085, 0.013, true)
    const shell = surface.along.div(period).fract()
    // A shell swells from its tail and ends round where the next is piped over it.
    const swell = shell.pow(0.6).mul(shell.oneMinus().smoothstep(0, 0.2))
    const pinched = band(surface, piping.inner[0], piping.inner[1]).t.mul(2).sub(1).abs().max(band(surface, piping.outer[0], piping.outer[1]).t.mul(2).sub(1).abs())
    const ridges = shell.mul(5).sub(pinched.mul(3)).fract().smoothstep(0.2, 0.5).mul(visibleDetail(footprint, 0.0015))
    this.colorNode = mix(color(hsl.integer(240, 8, 95)), color(hsl.integer(220, 12, 86)), swell.oneMinus().mul(0.4))
    this.normalNode = heightNormal(swell.mul(0.0012).add(ridges.mul(0.0001)).mul(visibleDetail(footprint, 0.003).mul(0.7).add(0.3)))
  }
}
/** The candy: gumdrops in their colors, sugar crystals glinting on them, and the canes striped red and white, a fine green stripe beside every red one, glossy. */
class CandyMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.3,
      envMap: frameStudio,
      envMapIntensity: 0.8,
      clearcoat: 0.8,
      clearcoatRoughness: 0.1,
    })
    const surface = frameSurface()
    const p = surface.position
    const footprint = footprintOf(surface)
    const isCane = surface.member.round().equal(ornamentMember + kinds.cane)
    // Each gumdrop picks its color by where it sits.
    const middle = p.xy.sub(surface.plane)
    const pick = hash(middle.x.mul(331).add(middle.y.mul(173)).abs().mul(100).floor())
    const palette = array(gumdropColors.map(tone => color(tone)))
    const gumdrop = palette.element(pick.mul(gumdropColors.length).floor().clamp(0, gumdropColors.length - 1).toInt())
    const crystals = mx_worley_noise_float(p.mul(1800)).smoothstep(0.35, 0.05).mul(visibleDetail(footprint, 0.0006))
    // The canes’ stripes wind round them, a red band and a fine green one each turn.
    const along = uv().x
    const round = uv().y
    const turn = along.div(0.024).add(round).fract()
    const red = turn.smoothstep(0.02, 0.05).mul(turn.smoothstep(0.42, 0.39))
    const green = turn.smoothstep(0.5, 0.52).mul(turn.smoothstep(0.58, 0.56))
    const cane = mix(mix(color(hsl.integer(90, 10, 95)), color(christmasColors.red), red), color(christmasColors.green), green)
    this.colorNode = select(isCane, cane, mix(gumdrop, gumdrop.mul(1.3).add(0.08), crystals.mul(0.5)))
    this.roughnessNode = select(isCane, float(0.14), mix(float(0.45), float(0.12), crystals))
    this.clearcoatNode = select(isCane, float(1), float(0.3))
    this.normalNode = heightNormal(select(isCane, float(0), crystals.mul(0.00012)))
  }
}

