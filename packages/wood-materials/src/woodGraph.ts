import type {Node} from 'three/webgpu'

import {feature, heightNormal, materialProperty, visibleDetail} from 'material-graph-kit'
import {clamp, float, hash, max, mix, mx_fractal_noise_float, mx_noise_float, mx_worley_noise_float, vec2, vec3} from 'three/tsl'

import {drawnSeedTurn} from './seeds.ts'

/** Where a point of the wood lies in its grain, in meters. */
export type WoodGrain = {
  /** how far across them, through the growth rings: the rings are the lines where it is whole multiples of a ring’s width */
  across: Float
  /** how far along the fibers */
  along: Float
  /** a value from 0 to 1 of its own for every piece of wood, which gives each piece its own figure and tone */
  piece: Float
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
/** What the geometry knows about a point of the wood. Every part is optional. */
export type WoodMask = {
  /** how deep in a hollow it lies, from 0 to 1, where old wax and dust gather, see `WoodFinish.grime` */
  hollow?: Float
  /** relief of its own in meters, like carving, which the wood’s own relief rides on */
  relief?: Float
  /** how much light reaches it, 1 everywhere by default, less in gaps and shadows painted in */
  shade?: Float
}
type Float = Node<'float'>

type Vec3 = Node<'vec3'>

const unit = (node: Float) => node.mul(0.5).add(0.5)
/** A uniform of the wood the material being drawn holds, see `WoodUniforms`. */
export function woodProperty(name: string, type: 'color'): Vec3
export function woodProperty(name: string, type: 'vec4'): Node<'vec4'>
export function woodProperty(name: string, type: 'color' | 'vec4') {
  return materialProperty(`wood.${name}`, type)
}

/**
 * Builds the graph of wood from the uniforms of the `wood` the material being drawn holds (see `WoodUniforms`), for wood whose grain lies as `grain` tells.
 *
 * A `mask` tells it where the geometry has hollows, shade and relief of its own; `normal` is the view-space normal its relief tilts, the surface’s own by default.
 */
export function createWoodGraph(grain: WoodGrain, mask: WoodMask = {}, normal?: Vec3): WoodGraph {
  const dark = woodProperty('dark', 'color')
  const light = woodProperty('light', 'color')
  const ringColor = woodProperty('ring', 'color')
  const stain = woodProperty('stain', 'color')
  const glow = woodProperty('glow', 'color')
  const rings = woodProperty('rings', 'vec4')
  const figure = woodProperty('figure', 'vec4')
  const features = woodProperty('features', 'vec4')
  const surface = woodProperty('surface', 'vec4')
  // The finish’s scale draws the whole grain smaller or larger, its rings, pores, figure, knots and burl alike.
  const scale = surface.w.max(0.01)
  const along = grain.along.div(scale).toVar('woodAlong')
  const across = grain.across.div(scale).toVar('woodAcross')
  // The seeds of the finish, the environment and the mesh turn every piece’s value round its unit, only taking off the whole turns they added, so seed 0 leaves even values a hair past 1 as they are.
  const turned = grain.piece.add(woodProperty('seed', 'vec4').x).add(drawnSeedTurn)
  const piece = turned.sub(turned.floor().sub(grain.piece.floor())).toVar('woodPiece')
  const seed = piece.mul(97.3).toVar('woodSeed')
  const footprint = max(along.fwidth(), across.fwidth()).max(1e-6).toVar('woodFootprint')
  // Knots: every cell of the grain, 0.8 m along by 0.4 m across, holds one by chance, an elongated eye the rings swirl round, well inside the cell so the swirl never reaches its edges: x the swirl, y the knot itself.
  const knots = feature(features.y, () => {
    const grid = vec2(along.mul(1.25), across.mul(2.5))
    const cell = grid.floor()
    // Ids stay below 2²⁴, where floats still hold every integer.
    const id = cell.x.add(512).mul(1031).add(cell.y.add(512)).add(seed.floor().mul(65_537))
    const center = vec2(hash(id.add(23)), hash(id.add(37))).mul(0.3).add(0.35)
    const radius = hash(id.add(53)).mul(0.01).add(0.008)
    const distance = grid.fract().sub(center).mul(vec2(0.8 * 0.55, 0.4)).length()
    const present = hash(id.add(11)).lessThan(features.y.mul(0.4)).select(float(1), float(0))
    return vec2(distance.div(radius.mul(3.2)).pow2().negate().exp(), float(1).sub(distance.div(radius)).smoothstep(0, 0.35)).mul(present)
  }, vec2(0)).toVar('woodKnots')
  // Burl grows in clusters of eyes, each warping the rings round it: x the warp, y the eyes.
  const burl = feature(features.z, () => {
    const warp = mx_fractal_noise_float(vec3(along.mul(16), across.mul(16), seed.add(9)), 4)
    const eyes = mx_worley_noise_float(vec3(along.mul(26), across.mul(26), seed).add(warp.mul(0.6)))
    return vec2(warp, eyes.smoothstep(0, 0.1).oneMinus()).mul(features.z)
  }, vec2(0)).toVar('woodBurl')
  const meander = mx_noise_float(vec3(along.mul(0.9), across.mul(5), seed)).add(mx_noise_float(vec3(along.mul(4), across.mul(18), seed.add(3))).mul(0.18)).mul(rings.w)
  const phase = across.mul(rings.x).add(meander).add(knots.x.mul(7)).add(burl.x.mul(22)).add(burl.y.mul(12)).toVar('woodRingPhase')
  // Late wood lines fade to their average before they could shimmer.
  const ringLines = mix(unit(phase.sin()).pow(rings.y), rings.z, phase.fwidth().smoothstep(0.8, 2.4)).toVar('woodRings')
  const porePhase = across.mul(450)
  const pores = mix(unit(mx_noise_float(vec3(along.mul(6), porePhase, seed.add(11)))), float(0.5), porePhase.fwidth().smoothstep(0.6, 2)).toVar('woodPores')
  const swing = unit(mx_noise_float(vec3(along.mul(1.4), across.mul(9), seed.add(5))))
  // Rays cut across the rings as short, glossy ribbons stretched along the grain.
  const flecks = feature(features.x, () => mx_worley_noise_float(vec3(along.mul(9), across.mul(160), seed.add(21))).smoothstep(0, 0.22).oneMinus().mul(visibleDetail(footprint, 0.006)).mul(features.x)).toVar('woodFlecks')
  const tone = hash(piece.mul(7919).floor().add(13)).sub(0.5).mul(figure.y.mul(2)).add(1)
  const shade = clamp(swing.sub(0.5).mul(figure.x).add(0.5).add(piece.sub(0.5).mul(0.3)).add(burl.y.mul(0.25)), 0, 1)
  const ringed = mix(mix(dark, light, shade), ringColor, ringLines.mul(0.5).add(burl.y.mul(0.3)))
  const flecked = mix(ringed, light.mul(1.15), flecks.mul(0.45))
  const knotted = mix(flecked, ringColor.mul(0.7), knots.y)
  const poreAmount = figure.z
  let albedo: Vec3 = knotted.mul(pores.sub(0.5).mul(poreAmount).mul(-0.3).add(1)).mul(tone).mul(stain)
  let roughness: Float = surface.x.add(pores.mul(poreAmount).mul(0.12)).sub(ringLines.mul(0.05)).sub(flecks.mul(0.15)).add(knots.y.mul(0.1))
  // Grain drawn smaller is cut shallower, so its slopes stay as steep.
  let height: Float = pores.mul(poreAmount).mul(0.00012).add(ringLines.mul(0.00005)).mul(figure.w).mul(visibleDetail(footprint, 0.003)).add(knots.y.mul(0.00008)).mul(scale).negate()
  const {hollow, relief, shade: lit} = mask
  if (hollow) {
    albedo = albedo.mul(float(1).sub(hollow.mul(features.w).mul(0.45)))
    roughness = roughness.add(hollow.mul(features.w).mul(0.2))
  }
  if (lit) {
    albedo = albedo.mul(lit)
  }
  if (relief) {
    height = height.add(relief)
  }
  const color = albedo.toVar('woodColor')
  return {
    clearcoat: surface.y,
    clearcoatRoughness: surface.z,
    color,
    glow: color.mul(glow),
    knot: knots.y,
    normal: heightNormal(height, normal),
    pores,
    relief: height,
    rings: ringLines,
    roughness: roughness.clamp(0.02, 1).toVar('woodRoughness'),
  }
}
