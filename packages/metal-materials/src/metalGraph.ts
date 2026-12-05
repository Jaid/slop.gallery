import type {Node} from 'three/webgpu'

import {attribute, color, float, Fn, If, luminance, max, mix, mx_fractal_noise_float, mx_noise_float, mx_worley_noise_float, positionLocal, vec2} from 'three/tsl'

import materialProperty from './materialProperty.ts'
import {heightNormal, visibleDetail} from './relief.ts'

/** The nodes every {@link MetalMaterial} built on the same graph shares, which subclasses can build on. */
export type MetalGraph = {
  /** how strong the lacquer is */
  clearcoat: Float
  clearcoatRoughness: Float
  /** how much of what gathers in hollows covers the point, from 0 to 1 */
  grime: Float
  metalness: Float
  /** the weight for screen-space reflections and the roughness to blur them by: the reflectance where it is metal, so a dark metal doesn’t mirror its surroundings as brightly as gold */
  metalrough: Node<'vec2'>
  normal: Vec3
  /** how much of the patina covers the point, from 0 to 1 */
  patina: Float
  /** the color of the reflections, the metal’s reflectance where it is metal and the albedo of the patina or scale over it elsewhere */
  reflectance: Vec3
  /** the height of the point’s fine relief in meters, before it tilts the normal */
  relief: Float
  roughness: Float
  /** how worn the point is, from 0 to 1 */
  wear: Float
}
/** What the geometry knows about a point of the metal, each from 0 to 1. Every part is optional. */
export type MetalMask = {
  /** how deep in a hollow it lies, where dirt, verdigris or rust gathers, see `MetalFinish.grime` */
  grime?: Float
  /** how deep in a hole through the metal it lies, which shows dark, unlit scale instead */
  hole?: Float
  /** how freshly honed or polished it is, like a ridge rubbed bright or the bevel of an edge, which keeps it bright and free of patina and relief, see `MetalFinish.polish` */
  polish?: Float
}
type Float = Node<'float'>

type Vec3 = Node<'vec3'>

const unit = (node: Float) => node.mul(0.5).add(0.5)
/** What a feature adds, built only on materials whose `enabled` uniform is above 0: every material running the graph takes the same branch, so finishes without the feature pay nothing for it, and derivatives stay valid. */
const feature = (enabled: Float, build: () => Float) => Fn(() => {
  const value = float(0).toVar()
  If(enabled.greaterThan(0), () => {
    value.assign(build())
  })
  return value
})()

/**
 * Builds the graph of a metal from the material properties named in {@link MetalMaterial}, which every material running it fills from its finish.
 *
 * A `mask` tells it where the geometry has holes, hollows and polished points.
 */
export function createMetalGraph(mask: MetalMask = {}): MetalGraph {
  const base = materialProperty('metalColor', 'color')
  const worn = materialProperty('wearColor', 'color')
  const patinaColor = materialProperty('patinaColor', 'color')
  const grimeColor = materialProperty('grimeColor', 'color')
  const surface = materialProperty('metalSurface', 'vec4')
  const wearing = materialProperty('metalWear', 'vec4')
  const patina = materialProperty('metalPatina', 'vec4')
  const patinaSurface = materialProperty('patinaSurface', 'vec4')
  const grain = materialProperty('metalGrain', 'vec4')
  const relief = materialProperty('metalRelief', 'vec4')
  const masking = materialProperty('metalMasking', 'vec4')
  const p = positionLocal
  const footprint = max(p.x.fwidth(), p.y.fwidth(), p.z.fwidth()).max(1e-6).toVar('metalFootprint')
  const wear = feature(wearing.x, () => unit(mx_fractal_noise_float(p.mul(wearing.y), 3)).smoothstep(0.42, 0.82).mul(wearing.x)).toVar('metalWearing')
  let covered: Float = feature(patina.x, () => {
    const cloud = unit(mx_fractal_noise_float(p.mul(patina.y).add(17.3), 4, 2.1, 0.5))
    // From the clouds’ rarest highs at 0 to below their lowest lows at 1.
    const edge = mix(float(0.84), float(0.2), patina.x)
    const clouds = cloud.smoothstep(edge.sub(patina.z), edge.add(patina.z))
    const freckles = mx_noise_float(p.mul(patina.y.mul(12)).add(5.1)).smoothstep(0.55, 0.8).mul(patina.w)
    return clouds.add(freckles).clamp(0, 1).mul(patinaSurface.z)
  })
  // Streaks run along the finest axis: they fade to their average once they would shimmer.
  const streaks = feature(grain.x.add(grain.y).add(grain.z), () => {
    const finest = max(grain.x, grain.y, grain.z)
    return mx_noise_float(p.mul(grain.xyz)).mul(visibleDetail(footprint, finest.reciprocal()))
  }).toVar('metalStreaks')
  const dimples = feature(relief.y, () => mx_worley_noise_float(p.mul(relief.y)).mul(visibleDetail(footprint, relief.y.reciprocal()))).toVar('metalDimples')
  let height = streaks.mul(grain.w).add(dimples.mul(relief.z))
  let reflectance = mix(base, worn, wear)
  let roughness = surface.x.add(wear.mul(wearing.z)).add(streaks.mul(relief.x)).add(dimples.mul(relief.w))
  const {grime: hollow, hole, polish} = mask
  if (polish) {
    covered = covered.mul(polish.oneMinus())
    reflectance = reflectance.mul(polish.mul(0.12).add(0.9))
    roughness = roughness.sub(polish.mul(masking.x))
    height = height.mul(polish.oneMinus())
  }
  const coverage = covered.toVar('metalPatinaCoverage')
  reflectance = mix(reflectance, patinaColor, coverage)
  let metalness: Float = mix(surface.y, patinaSurface.y, coverage)
  roughness = mix(roughness, patinaSurface.x, coverage)
  let gathered: Float = float(0)
  if (hollow) {
    // Deposits gather in patches, thicker in some hollows than in others.
    const deposit = feature(masking.y, () => hollow.mul(masking.y).mul(unit(mx_noise_float(p.mul(70).add(3.3))).smoothstep(0.15, 0.75).mul(0.6).add(0.4)).clamp(0, 1)).toVar('metalGrime')
    reflectance = mix(reflectance, grimeColor, deposit)
    metalness = mix(metalness, masking.w, deposit)
    roughness = mix(roughness, masking.z, deposit)
    gathered = deposit
  }
  if (hole) {
    reflectance = mix(reflectance, color(0x0B_09_08), hole)
    metalness = metalness.mul(hole.oneMinus())
    roughness = mix(roughness, float(0.95), hole)
  }
  const finalReflectance = reflectance.toVar('metalReflectance')
  const finalMetalness = metalness.clamp(0, 1).toVar('metalMetalness')
  const finalRoughness = roughness.clamp(0.02, 1).toVar('metalRoughness')
  // Blotches in the lacquer’s film, so the coat is not a perfect mirror either.
  const film = feature(surface.z, () => unit(mx_noise_float(p.mul(7.3).add(11.7))))
  return {
    clearcoat: surface.z,
    clearcoatRoughness: surface.w.add(film.mul(0.05)).add(wear.mul(0.05)),
    grime: gathered,
    metalness: finalMetalness,
    metalrough: vec2(luminance(finalReflectance).mul(finalMetalness), finalRoughness),
    normal: heightNormal(height),
    patina: coverage,
    relief: height,
    reflectance: finalReflectance,
    roughness: finalRoughness,
    wear,
  }
}

let plainGraph: MetalGraph | undefined
const maskedGraphs = new Map<string, MetalGraph>

/** The graph of every metal without a mask, or of every metal reading its mask from the vec2 attribute `mask` (how deep in a hole, how polished), built the first time it is asked for. */
export default function metalGraph(mask?: string) {
  if (!mask) {
    plainGraph ??= createMetalGraph()
    return plainGraph
  }
  let graph = maskedGraphs.get(mask)
  if (!graph) {
    const values = attribute<'vec2'>(mask, 'vec2')
    graph = createMetalGraph({
      hole: values.x,
      polish: values.y,
    })
    maskedGraphs.set(mask, graph)
  }
  return graph
}
