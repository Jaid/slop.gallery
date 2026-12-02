import type {ScatteredFeature} from '../lib/cells.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, max, mix, mx_fractal_noise_float, mx_noise_float, mx_noise_vec3, positionGeometry, select} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, line, visibleDetail} from '#src/lib/materials/filters.ts'

import {nearestFeature} from '../lib/cells.ts'

type Float = Node<'float'>

const unit = (node: Float) => node.mul(0.5).add(0.5)
/** the lattice the snowflakes are strewn on, one at most to each cell, in meters */
export const flakeSpacing = 0.06
/** the share of the cells that hold a flake, between and within the clusters */
export const flakeShare = {
  least: 0.25,
  most: 1,
}
/** the radius of the smallest flake’s rounded body and how much larger the largest is, in meters, in the thick of a cluster, and how much of that they reach away from them */
export const flakeRadius = {
  least: 0.006,
  range: 0.0146,
  sparse: 0.6,
}
/** how far a petal reaches past the rounded body, as a share of its radius, at most */
export const flakePetal = 0.3
/** how far the smoky halo round a flake reaches, as a share of its radius, past its farthest petal; with the largest flake, still within half a cell, which is as far as the search for the nearest flake looks */
export const flakeHalo = 1.45
/** the share of the face the flakes cover on average, which the flakes too small for the pixels fade into: the share of the stone’s volume they fill, from a Monte Carlo count of their sizes, shapes and crowding */
export const flakeCover = 0.015

/**
 * Snowflake obsidian, the volcanic glass of the rhyolite flows of Utah and Mexico, which the Aztecs ground into mirrors: black as ink and glassy, with faint smoky bands where the lava flowed, and strewn with spherulites of white cristobalite, crystals that grew outward in radiating needles where the glass began to devitrify, so every face cuts them into gray-white snowflakes with fibrous, petaled edges.
 *
 * Polished to a mirror, like the Aztecs’ own. The flakes take the polish less well than the glass. Each is a sphere in the block, mapped in the meters of its geometry, so a flake on an edge folds round it, and one only grazed shows as a small, faint disc.
 */
export default class ObsidianStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      roughness: 0.04,
      envMapIntensity: 1,
    })
    this.name = 'Snowflake obsidian'
    const p = positionGeometry
    const footprint = max(p.x.fwidth(), max(p.y.fwidth(), p.z.fwidth())).toVar('obsidianFootprint')
    const meters = (field: Float) => field.div(field.fwidth().max(1e-7)).mul(footprint)
    // The flow: thin, smoky bands of glass a little richer in microlites, drawn out and folded as the lava crept along.
    const flow = (q: Node<'vec3'>) => {
      const flowing = q.add(mx_noise_vec3(q.mul(0.8)).mul(0.3)).add(mx_noise_vec3(q.mul(3.1).add(5)).mul(0.04))
      return flowing.y.mul(9).add(flowing.x.mul(2.5)).add(mx_fractal_noise_float(flowing.mul(1.6), 3, 2, 0.5).mul(2))
    }
    const flowPhase = flow(p).toVar('obsidianFlow')
    const smoke = unit(flowPhase.mul(Math.PI).sin()).smoothstep(0.5, 1).mul(unit(mx_noise_float(p.mul(1.2).add(17))).smoothstep(0.3, 0.75))
    const streak = line(meters(flowPhase.mul(Math.PI * 6).sin()), 0.0004).mul(unit(mx_noise_float(p.mul(2.2).add(3))).smoothstep(0.55, 0.8))
    let glass: Node<'vec3'> = mix(color(hsl.integer(270, 6, 6)), color(hsl.integer(60, 10, 16)), smoke.mul(0.8))
    glass = mix(glass, color(hsl.integer(70, 7, 16)), streak.mul(0.5))
    // The flakes: spheres of needles radiating from a middle, their edges broken into petals and frayed into single needles.
    // They grew thickest and largest in clusters strung out along the flow bands between the smoky ones, where the glass held most water.
    const crowding = (center: Node<'vec3'>) => unit(mx_noise_float(center.mul(4).add(29))).mul(0.6).add(unit(flow(center).mul(Math.PI).sin().negate()).mul(0.6)).smoothstep(0.4, 0.95)
    const flakeSize = (feature: ScatteredFeature) => feature.random.y.pow(1.3).mul(flakeRadius.range).add(flakeRadius.least).mul(crowding(feature.center).mul(1 - flakeRadius.sparse).add(flakeRadius.sparse))
    const flake = nearestFeature(p, flakeSpacing, center => crowding(center).mul(flakeShare.most - flakeShare.least).add(flakeShare.least), 3, feature => feature.offset.length().div(flakeSize(feature)))
    const random = flake.random.toVar('obsidianFlakeRandom')
    const radius = flakeSize(flake).toVar('obsidianFlakeRadius')
    const reach = flake.offset.length().toVar('obsidianFlakeReach')
    // None of the cells round `p` may hold a flake, or the nearest may be too far to show.
    const present = select(flake.distance.lessThan(flakeHalo), float(1), float(0))
    const direction = flake.offset.div(reach.max(1e-6))
    const petals = unit(mx_noise_float(direction.mul(4.5).add(random.mul(40)))).smoothstep(0.2, 0.8)
    const needles = mix(float(0.5), unit(mx_noise_float(direction.mul(90).add(random.zxy.mul(60)))), visibleDetail(footprint, 0.0015))
    const edge = radius.mul(petals.mul(needles.mul(0.5).add(0.5)).mul(flakePetal).add(1)).mul(needles.mul(0.16).add(0.92))
    // Densest in the middle, thinning toward the frayed edge, where the glass shows between the needles.
    const density = reach.div(edge).smoothstep(0.45, 1).oneMinus().mul(0.35).add(0.65).mul(needles.mul(0.3).add(0.7))
    // Flakes too small for the pixels fade into their share of the face, before they could crawl.
    const sharp = footprint.smoothstep(radius.mul(0.3), radius.mul(1.2)).oneMinus()
    const covered = insideBy(reach.sub(edge), footprint).mul(density).mul(present)
    const snow = mix(float(flakeCover), covered, sharp).toVar('obsidianSnow')
    // A smoky halo, where the glass round a flake is clouded with needles just begun.
    const halo = reach.div(radius).smoothstep(1, flakeHalo).oneMinus().mul(present).mul(sharp).mul(0.35)
    const whites = mix(color(hsl.integer(85, 4, 93)), color(hsl.integer(70, 6, 82)), random.z)
    const stone = mix(mix(glass, color(hsl.integer(70, 5, 22)), halo), whites, snow)
    this.colorNode = stone
    this.roughnessNode = float(0.035).add(snow.mul(0.3)).add(smoke.mul(0.01))
    this.normalNode = heightNormal(snow.mul(-0.000008).add(mx_noise_float(p.mul(22)).mul(0.00002)))
  }
}
