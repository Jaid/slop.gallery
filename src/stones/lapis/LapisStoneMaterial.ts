import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, max, mix, mx_fractal_noise_float, mx_noise_float, mx_noise_vec3, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, inside, insideBy, line, visibleDetail} from '#src/lib/materials/filters.ts'

import {nearestFeature} from '../lib/cells.ts'
import {boxDistance, randomTurn} from '../lib/crystals.ts'
import {stoneFootprint} from '../lib/sampling.ts'

type Float = Node<'float'>

const unit = (node: Float) => node.mul(0.5).add(0.5)
/** the lattice the pyrite grains are strewn on, one at most to each cell, in meters */
export const pyriteSpacing = 0.022
/** the half-edge of the smallest pyrite cube and how much larger the largest is, in meters; even the largest, turned with a corner toward any point, reaches less than half a cell, as far as the search for the nearest grain looks */
export const pyriteSize = {
  least: 0.0012,
  range: 0.0042,
}
/** how far the cubes’ edges are rounded off, as a share of their half-edge */
export const pyriteRounding = 0.15
/** the share of the face the pyrite covers where its grains are too small to draw */
const pyriteCover = 0.02

/**
 * Lapis lazuli from the mines of Sar-i Sang in the Kokcha valley of Badakhshan, worked for six thousand years and ground into ultramarine for the robes of painted Madonnas: lazurite of the deepest violet-blue, mottled lighter and darker, with drifts and streaks of white calcite and gray-blue diopside where the stone is poorer, and strewn with grains of brassy pyrite that glint like stars.
 *
 * Polished to a gloss. The pyrite shines in its own brassy color and takes the polish harder than the lazurite round it. Its grains are little cubes, turned every way and cut by every face. Mapped in the meters of the geometry.
 */
export default class LapisStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      roughness: 0.14,
      envMapIntensity: 0.9,
    })
    this.name = 'Lapis lazuli'
    const p = positionGeometry
    const footprint = stoneFootprint(p).toVar('lapisFootprint')
    const meters = (field: Float) => field.div(field.fwidth().max(1e-7)).mul(footprint)
    const warped = p.add(mx_noise_vec3(p.mul(1.1)).mul(0.12)).toVar('lapisWarped')
    // The lazurite: mottled from violet-black to a vivid ultramarine, in patches with crisp edges where the crystals grew in clumps.
    const mottle = unit(mx_fractal_noise_float(warped.mul(5), 4, 2.1, 0.55)).toVar('lapisMottle')
    const clump = inside(meters(float(0.56).sub(unit(mx_fractal_noise_float(warped.mul(14).add(3), 3, 2, 0.5))))).mul(visibleDetail(footprint, 0.01))
    const fleck = mix(float(0.5), unit(mx_noise_float(p.mul(240).add(5))), visibleDetail(footprint, 0.003))
    let stone: Node<'vec3'> = mix(color(hsl.integer(274, 58, 21)), color(hsl.integer(267, 86, 31)), mottle.smoothstep(0.25, 0.55))
    stone = mix(stone, color(hsl.integer(263, 93, 40)), mottle.smoothstep(0.55, 0.8).max(clump.mul(0.6)))
    stone = stone.mul(fleck.sub(0.5).mul(0.3).add(1))
    // Where the stone is poorer in lazurite, gray-blue diopside clouds it, and white calcite gathers in mottled drifts that fray out into the blue, and in streaks along its grain.
    const poor = unit(mx_fractal_noise_float(warped.mul(vec3(1.4, 3.2, 1.6)).add(9), 3, 2, 0.5)).smoothstep(0.62, 0.82).toVar('lapisPoor')
    const drift = unit(mx_fractal_noise_float(warped.mul(vec3(9, 12, 9)).add(21), 4, 2.3, 0.62)).toVar('lapisDrift')
    const calcite = drift.add(poor.mul(0.45)).smoothstep(0.8, 1).mul(poor.smoothstep(0, 0.4)).toVar('lapisCalcite')
    const streakCourse = mx_noise_float(warped.mul(vec3(1.8, 5, 2.2)).add(33)).add(mx_noise_float(p.mul(12)).mul(0.04))
    const streak = line(meters(streakCourse).div(unit(mx_noise_float(p.mul(9).add(2))).mul(1.4).add(0.3)), 0.0012).mul(unit(mx_noise_float(p.mul(2.4).add(4))).smoothstep(0.45, 0.75))
    const white = max(calcite, streak.mul(0.85)).toVar('lapisWhite')
    // The calcite is dusted through with blue where it meets the lazurite.
    const dusted = mix(color(hsl.integer(252, 4, 95)), color(hsl.integer(260, 40, 64)), drift.smoothstep(0.98, 0.82).mul(0.3).add(fleck.mul(0.1)))
    stone = mix(stone, color(hsl.integer(256, 30, 48)), poor.mul(0.25))
    stone = mix(stone, dusted, white)
    // The pyrite: little cubes turned every way, thinly scattered, crowding in streaks and clusters.
    const grainSize = (random: Node<'vec3'>) => random.y.pow(2).mul(pyriteSize.range).add(pyriteSize.least)
    const crowding = (center: Node<'vec3'>) => unit(mx_noise_float(center.mul(5).add(41))).smoothstep(0.4, 0.9).mul(0.6).add(unit(mx_noise_float(center.mul(17).add(8))).smoothstep(0.65, 0.85).mul(0.4)).add(0.05)
    const grain = nearestFeature(p, pyriteSpacing, crowding, 6, ({offset, random}) => {
      const size = grainSize(random)
      return boxDistance(randomTurn(offset, random.zxy), vec3(size)).sub(size.mul(pyriteRounding))
    })
    const sharp = visibleDetail(footprint, 0.005)
    const pyrite = mix(float(pyriteCover), insideBy(grain.distance, footprint), sharp).mul(white.oneMinus()).toVar('lapisPyrite')
    const brass = mix(color(hsl.integer(90, 72, 86)), color(hsl.integer(84, 64, 74)), grain.random.z)
    this.colorNode = mix(stone, brass, pyrite)
    // Half metal: the room round it is too dim to show pyrite in its reflections alone.
    this.metalnessNode = pyrite.mul(sharp).mul(0.5)
    this.roughnessNode = float(0.14).add(white.mul(0.06)).add(mottle.sub(0.5).mul(0.04)).sub(pyrite.mul(0.06))
    this.normalNode = heightNormal(pyrite.mul(0.000012).sub(white.mul(0.000008)).add(mx_noise_float(p.mul(26)).mul(0.00003)))
  }
}
