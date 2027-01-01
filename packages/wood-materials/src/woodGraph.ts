import type {WoodMarks} from './marks.ts'
import type {Cut} from './sawing.ts'
import type {Node, TextureNode} from 'three/webgpu'

import {feature, riseNormal, visibleDetail} from 'material-graph-kit'
import {clamp, float, hash, max, mix, texture, vec2, vec3} from 'three/tsl'

import {fieldSizes} from './fieldSizes.ts'
import fieldTexture from './fieldTexture.ts'
import {rollsOf} from './rolls.ts'
import {sawnFace} from './sawing.ts'
import {drawnSeedTurn} from './seeds.ts'
import {woodProperty} from './woodProperty.ts'

/** Where a point of the wood lies in its grain, in meters. */
export type WoodGrain = {
  /** how far across the fibers */
  across: Float
  /** how far along them */
  along: Float
  /** how the face cuts the log’s growth rings, by default as its `sawing` uniform tells, every piece a little differently */
  cut?: Cut
  /** how far the face runs square to the fibers, 1 on the end of a board, whose fibers it cuts to dots, 0 by default */
  end?: Float
  /** where the point lies on the piece’s own face, which marks are laid over, `across` and `along` by default */
  face?: {
    across: Float
    along: Float
  }
  /** a value from 0 to 1 of its own for every piece of wood, which gives each piece its own figure and tone */
  piece: Float
  /** where the point lies on the whole of a laid surface, for marks left across its joints, `along` and `across` by default */
  place?: Vec2
  /** how far `across` and `along` change to the next pixel on the right and the one below, by default as they do, which jumps wherever one piece ends and the next begins */
  rate?: {
    across: Vec2
    along: Vec2
  }
}
/** The nodes every material built on the same graph shares, which subclasses and layouts can build on. */
export type WoodGraph = {
  /** how strong the clear coat is */
  clearcoat: Float
  clearcoatRoughness: Float
  /** the albedo */
  color: Vec3
  /** the light it scatters back from its surroundings, its albedo times the material’s glow */
  glow: Vec3
  /** how much of a knot covers the point, from 0 to 1 */
  knot: Float
  normal: Vec3
  /** how open the pores are, around 0.5 */
  pores: Float
  /** the height of the point’s fine relief in meters, before it tilts the normal */
  relief: Float
  /** how much of the late wood of a growth ring covers the point, from 0 to 1 */
  rings: Float
  roughness: Float
}
/** What else a wood graph is built on. */
export type WoodSurface = {
  /** what a tool or the years left on the wood, like `adzeMarks()` */
  marks?: WoodMarks
  /** the view-space normal its relief tilts, the surface’s own by default */
  normal?: Vec3
}
/** What the geometry knows about a point of the wood. Every part is optional. */
export type WoodMask = {
  /** how deep in a hollow it lies, from 0 to 1, where old wax and dust gather, see `WoodFinish.grime` */
  hollow?: Float
  /** relief of its own in meters, like carving, which the wood’s own relief rides on */
  relief?: Float
  /** how much rougher the finish is there, below 0 where it is polished, 0 by default */
  roughness?: Float
  /** how much light reaches it, 1 everywhere by default, less in gaps and shadows painted in */
  shade?: Float
}
type Float = Node<'float'>
type Vec2 = Node<'vec2'>
type Vec3 = Node<'vec3'>

/** how often a field repeats per meter along and across the fibers */
const slowRate = vec2(0.12, 0.19)
const driftRate = vec2(0.69, 0.85)
const fiberRate = vec2(2, 3.5)
const burlRate = vec2(1.7, 1.7)
const stockRate = 0.35
/** how much softer than their pixels the rings and the fibers are filtered, as their fine, hard lines would flicker */
const ringBlur = 1.5
const fiberBlur = 1.3
/** how many texels the stock holds across its rings */
const stockRows = fieldSizes.stock[1]
/** the size of the cells of the grain that hold a knot by chance, along and across, in meters */
const knotCell = vec2(1.2, 0.4)
/** the pixels to the right and below, as a field is filtered by them */
const pixelsOf = ({along, across}: Required<WoodGrain>['rate']) => [vec2(along.x, across.x), vec2(along.y, across.y)] as const
/** how much a pixel covers, by how far a coordinate changes across it */
const reachOf = (rate: Vec2) => rate.x.abs().add(rate.y.abs())
/**
 * Builds the graph of wood from the uniforms of the `wood` the material being drawn holds (see `WoodUniforms`), for wood whose grain lies as `grain` tells.
 *
 * Its rings, fibers and figure come from three small fields the page makes once (see `fields.ts`), which every wood cuts its pieces from, so it is cheap to draw and calm from afar.
 *
 * A `mask` tells it where the geometry has hollows, shade and relief of its own.
 */
export function createWoodGraph(grain: WoodGrain, mask: WoodMask = {}, {marks, normal}: WoodSurface = {}): WoodGraph {
  const dark = woodProperty('color.dark', 'color')
  const light = woodProperty('color.light', 'color')
  const ringColor = woodProperty('color.ring', 'color')
  const glow = woodProperty('glow', 'color')
  const rings = woodProperty('rings', 'vec4')
  const kind = woodProperty('kind', 'vec4')
  const features = woodProperty('features', 'vec4')
  const surface = woodProperty('surface', 'vec4')
  const {x: poreAmount, y: depth, z: brushed} = woodProperty('relief', 'vec4')
  // The finish’s scale draws the whole grain smaller or larger, its rings, pores, figure, knots and burl alike.
  const scale = surface.w.max(0.01)
  const along = grain.along.div(scale).toVar('woodAlong')
  const across = grain.across.div(scale).toVar('woodAcross')
  const change = grain.rate ?? {
    along: vec2(grain.along.dFdx(), grain.along.dFdy()),
    across: vec2(grain.across.dFdx(), grain.across.dFdy()),
  }
  const rate = {
    along: change.along.div(scale).toVar('woodAlongRate'),
    across: change.across.div(scale).toVar('woodAcrossRate'),
  }
  const [right, below] = pixelsOf(rate)
  const footprint = max(reachOf(rate.along), reachOf(rate.across)).max(1e-6).toVar('woodFootprint')
  // The seeds of the finish, the environment and the mesh turn every piece’s value round its unit, only taking off the whole turns they added, so seed 0 leaves even values a hair past 1 as they are.
  const turned = grain.piece.add(woodProperty('seed', 'vec4').x).add(drawnSeedTurn)
  const piece = turned.sub(turned.floor().sub(grain.piece.floor())).toVar('woodPiece')
  const roll = rollsOf(piece.mul(2 ** 24).toUint().toVar('woodPieceId'))
  const shift = vec2(roll(20), roll(21)).toVar('woodShift')
  const figure = texture(fieldTexture('figure'))
  const look = (field: TextureNode, point: Vec2, often: Vec2, blur = 1) => field.sample(point).grad(right.mul(often).mul(blur), below.mul(often).mul(blur)) as Node<'vec4'>
  const face = vec2(along, across)
  const slow = look(figure, face.mul(slowRate).add(shift), slowRate).toVar('woodSlow')
  const drift = look(figure, face.mul(driftRate).add(shift.yx), driftRate).toVar('woodDrift')
  const knots = feature<'vec3'>(features.y, () => branch(along, across, footprint, drift.y.sub(0.5), roll), vec3(0)).toVar('woodKnots')
  const {x: bow, y: swell, z: knot} = knots
  // Burl grows in clusters of eyes, each warping the fibers and the rings round it: x the warp, y the eyes, z the dark bud in the middle of each.
  const burl = feature<'vec3'>(features.z, () => {
    const field = look(figure, face.mul(burlRate).add(shift), burlRate)
    return vec3(field.x.sub(0.5).add(field.y.sub(0.5).mul(0.12)), field.z, field.z.smoothstep(0.45, 0.85)).mul(features.z)
  }, vec3(0)).toVar('woodBurl')
  // Fibers and rings wander together, the rings further.
  const sway = slow.x.sub(0.5).mul(rings.y).toVar()
  const quiver = drift.x.sub(0.5).mul(rings.y).toVar()
  const fiber = across.add(sway.mul(0.017)).add(quiver.mul(0.0023)).sub(bow).add(burl.x.mul(0.06)).add(burl.y.mul(0.03))
  const cut = grain.cut ?? sawnFace(along, across, roll)
  const growth = cut.growth.div(grain.cut ? scale : float(1)).add(sway.mul(0.024)).add(quiver.mul(0.0025)).sub(swell.mul(0.015)).add(burl.x.mul(0.075)).add(burl.y.mul(0.05)).toVar('woodRadius')
  const ringRate = rings.x.mul(roll(25).mul(0.5).add(0.75)).toVar()
  // The rings jump into another log wherever a piece ends, so their own change is only trusted as far as a face can cut them.
  const limit = burl.y.add(burl.x.abs()).mul(8).add(2)
  const cutAcross = (pixel: Vec2, rise: Float) => {
    const most = pixel.length().mul(limit)
    return rise.clamp(most.negate(), most)
  }
  const growthRate = vec2(cutAcross(right, growth.dFdx()), cutAcross(below, growth.dFdy())).toVar('woodGrowthRate')
  const stockGradient = (pixel: Vec2, rise: Float) => vec2(pixel.x.mul(stockRate), rise.mul(ringRate)).mul(ringBlur)
  const log = (texture(fieldTexture('stock')).sample(vec2(along.mul(stockRate), growth.mul(ringRate)).add(shift.yx)).depth(kind.x.toInt()).grad(stockGradient(right, growthRate.x), stockGradient(below, growthRate.y)) as Node<'vec4'>).toVar('woodLog')
  const threads = look(texture(fieldTexture('fibers')), vec2(along, fiber).mul(fiberRate).add(vec2(roll(26), roll(27))), fiberRate, fiberBlur).toVar('woodThreads')
  const lengthwise = grain.end?.oneMinus() ?? float(1)
  const late = log.x.toVar('woodRings')
  const silk = threads.x.sub(0.5).mul(lengthwise).toVar('woodSilk')
  // Ring-porous woods open their vessels in spring, the others all year.
  const pores = threads.y.mul(mix(float(1), late.mul(2.4).min(1.4), kind.y)).mul(poreAmount).toVar('woodPores')
  const flecks = feature(features.x, () => threads.z.mul(cut.quarter.pow2().smoothstep(0.35, 0.95)).mul(drift.y.smoothstep(0.2, 0.7)).mul(features.x)).toVar('woodFlecks')
  const tone = hash(piece.mul(7919).floor().add(13)).sub(0.5).mul(woodProperty('color.variation', 'float').mul(2)).add(1)
  const shade = clamp(log.z.sub(0.42).mul(kind.z).add(slow.y.sub(0.5).mul(0.35)).add(piece.sub(0.5).mul(0.3)).add(burl.x.mul(0.5)).sub(burl.y.mul(0.35)).add(0.5), 0, 1)
  const ringed = mix(mix(dark, light, shade), ringColor, late.mul(mix(float(0.95), float(0.7), kind.y)).add(burl.z.mul(0.7)).min(1))
  // Woods with closed pores are smooth, with hardly a fiber to see.
  const veined = ringed.mul(silk.mul(poreAmount.mul(0.75).add(0.3)).add(drift.y.sub(0.5).mul(0.2)).add(slow.y.sub(0.5).mul(0.2)).add(1))
  const pored = mix(veined, ringColor.mul(0.6), pores.mul(1.1).min(1))
  const flecked = mix(pored, light.mul(1.15), flecks.mul(0.5))
  const knotted = mix(flecked, ringColor.mul(0.5), knot)
  let albedo: Vec3 = knotted.mul(tone)
  let roughness: Float = surface.x.add(pores.mul(0.14)).sub(late.mul(0.05)).sub(silk.mul(0.08)).sub(flecks.mul(0.15)).add(knot.mul(0.1))
  // Late wood lies a little deeper, unless a wire brush wore the soft early wood away between it. Grain drawn smaller is cut shallower, so its slopes stay as steep.
  const ridge = brushed.mul(0.0007).sub(depth.mul(0.00005)).mul(scale).toVar('woodRidge')
  let height: Float = knot.mul(-0.00012).mul(scale)
  albedo = albedo.mul(float(1).sub(late.oneMinus().mul(brushed).mul(0.16)))
  const {hollow} = mask
  if (hollow) {
    albedo = albedo.mul(float(1).sub(hollow.mul(features.w).mul(0.45)))
    roughness = roughness.add(hollow.mul(features.w).mul(0.2))
  }
  const {across: faceAcross, along: faceAlong} = grain.face ?? grain
  const marked = marks?.({
    across: faceAcross,
    along: faceAlong,
    footprint: footprint.mul(scale),
    piece,
    place: grain.place ?? vec2(faceAlong, faceAcross),
  })
  for (const {relief, roughness: rougher, shade: lit} of [mask, marked ?? {}]) {
    if (rougher) {
      roughness = roughness.add(rougher)
    }
    if (lit) {
      albedo = albedo.mul(lit)
    }
    if (relief) {
      height = height.add(relief)
    }
  }
  const color = albedo.toVar('woodColor')
  // The slopes of the rings and the fibers are known exactly, where the height’s would come in blocks of 2×2 pixels.
  const ringSlope = log.y.sub(0.5).mul(ringRate).mul(stockRows).mul(ridge)
  const fiberSlope = threads.w.sub(0.5).mul(lengthwise).mul(poreAmount.mul(0.35).add(0.1)).mul(depth.add(brushed.mul(1.5)))
  const rise = vec2(height.dFdx(), height.dFdy()).add(growthRate.mul(ringSlope)).add(change.across.mul(fiberSlope))
  return {
    clearcoat: surface.y,
    clearcoatRoughness: surface.z,
    color,
    glow: color.mul(glow),
    knot,
    normal: riseNormal(rise, normal),
    pores,
    relief: height.add(late.mul(ridge)),
    rings: late,
    roughness: roughness.clamp(0.02, 1).toVar('woodRoughness'),
  }
}

/** A short branch shows as an oblique eye with a split from its heart, which pushes the fibers and the rings round it aside: x how far the fibers bow, y how close it is, z the eye itself. */
function branch(along: Float, across: Float, footprint: Float, rough: Float, roll: ReturnType<typeof rollsOf>) {
  const grid = vec2(along, across).div(knotCell).add(vec2(roll(22), roll(23)))
  const cell = grid.floor()
  // Ids stay below 2²⁴, where floats still hold every integer.
  const id = cell.x.add(512).mul(1031).add(cell.y.add(512)).add(roll(24).mul(128).floor().mul(65_537)).toVar()
  const chance = (stream: number) => hash(id.add(stream))
  const local = grid.fract().sub(vec2(chance(23), chance(37)).mul(0.3).add(0.35)).mul(knotCell).toVar()
  const radius = chance(53).pow2().mul(0.014).add(0.006).toVar()
  const x = local.x
  const y = local.y.add(x.mul(chance(71).sub(0.5)).mul(0.2)).toVar()
  const distance = vec2(x.mul(chance(83).mul(0.35).add(0.45)), y).length().toVar()
  const swell = distance.div(radius.mul(3.2)).pow2().negate().exp()
  const core = distance.add(rough.mul(0.006))
  const r = core.div(radius).toVar()
  const thin = (d: Float, half: number) => clamp(float(0.5).sub(d.abs().sub(half).div(footprint)), 0, 1).mul(float(half * 2).div(footprint).min(1))
  const curls = r.mul(radius.mul(514).add(12)).sin().mul(0.14).mul(visibleDetail(footprint, radius.mul(0.32)))
  const split = thin(y.add(rough.mul(0.006)).sub(x.mul(chance(97).sub(0.5)).mul(0.33)), 0.00072).mul(x.abs().div(radius).smoothstep(0, 5).oneMinus()).mul(chance(101).smoothstep(0.06, 0.45))
  const eye = r.smoothstep(0.54, 1.25).oneMinus().mul(curls.add(0.52)).add(r.smoothstep(0, 0.45).oneMinus().mul(0.28)).add(thin(core.sub(radius), 0.0011).mul(0.3)).add(split.mul(0.4))
  const present = chance(11).lessThan(woodProperty('features', 'vec4').y.mul(0.6)).select(float(1), float(0))
  return vec3(y.mul(swell), swell, eye.min(0.92)).mul(present)
}
