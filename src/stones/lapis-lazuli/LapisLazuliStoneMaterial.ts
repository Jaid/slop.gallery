import {color, float, mix, mx_noise_float, mx_noise_vec3, positionGeometry, select, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, line, visibleDetail} from '#src/lib/materials/filters.ts'

import {cellRandom} from '../lib/cells.ts'
import {boxDistance, randomTurn} from '../lib/crystals.ts'
import {stoneFootprint, stoneGrain, unitNoise} from '../lib/sampling.ts'

const pyriteSpacing = 0.032

/** Badakhshan lapis: clouds of ultramarine lazurite, broken seams of calcite and little brass-colored cubes of pyrite. */
export default class LapisLazuliStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.23})
    this.name = 'Lapis lazuli'
    const p = positionGeometry
    const pixel = stoneFootprint(p).toVar()
    const flow = p.add(mx_noise_vec3(p.mul(1.7).add(11)).mul(0.24)).toVar()
    const cloud = unitNoise(flow.mul(vec3(1.55, 2.7, 1.8))).smoothstep(0.21, 0.79)
    const meal = stoneGrain(p, pixel, 0.034, 30).toVar()
    const grain = stoneGrain(p, pixel, 0.0045, 5).toVar()
    const lazurite = mix(color(0x12_21_64), color(0x30_52_A7), cloud).mul(meal.mul(0.38).add(grain.mul(0.19)).add(1))
    // Calcite grew along breaks and spread into cloudy lenses on one side of them.
    const drift = mx_noise_float(p.mul(vec3(1.8, 2.8, 2.1)).add(7)).mul(0.21).add(mx_noise_float(p.mul(12).add(21)).mul(0.024))
    const bedding = p.dot(vec3(0.49, 0.86, 0.26)).add(drift)
    const fracture = bedding.div(0.57).add(0.5).fract().sub(0.5).mul(0.57).toVar()
    const impurity = unitNoise(flow.mul(vec3(2.8, 4.1, 2.32)).add(42)).toVar()
    const swell = impurity.smoothstep(0.34, 0.76)
    const thread = line(fracture.abs().div(swell.mul(3.2).add(0.39)), 0.0039).mul(impurity.smoothstep(0.28, 0.56))
    const lens = fracture.sub(swell.mul(0.048)).abs().smoothstep(0.012, 0.081).oneMinus().mul(swell.pow2()).toVar()
    const calcite = thread.max(lens.mul(0.83)).toVar()
    const veil = unitNoise(flow.mul(4.3).add(13)).smoothstep(0.54, 0.84).mul(0.63)
    const host = mix(mix(lazurite, color(0x65_7B_A4), veil), mix(color(0xAB_AF_B2), color(0xED_E6_D7), swell), calcite)
    // Each cube fits well inside its own lattice pocket, including after rotation.
    // Pyrite grew in clusters, especially along the margins of the calcite.
    const lattice = p.div(pyriteSpacing)
    const pocket = lattice.floor().toVar()
    const random = cellRandom(pocket).toVar()
    const center = cellRandom(pocket, 1).mul(0.32).add(0.34)
    const local = randomTurn(lattice.fract().sub(center), cellRandom(pocket, 2))
    const half = random.y.pow2().mul(0.102).add(0.062)
    const cube = boxDistance(local, vec3(half, half.mul(0.87), half.mul(1.12)))
    const cluster = unitNoise(flow.mul(12).add(66)).smoothstep(0.53, 0.71).mul(0.62).add(lens.mul(0.49)).add(0.031).min(1)
    const pyrite = insideBy(cube, pixel.div(pyriteSpacing).min(0.09)).mul(select(random.x.lessThan(cluster), float(1), float(0)))
      .mul(visibleDetail(pixel, 0.011)).toVar()
    this.colorNode = mix(host, mix(color(0xBD_8F_44), color(0xED_CA_7A), random.z), pyrite)
    this.metalnessNode = pyrite.mul(0.72)
    this.roughnessNode = mix(float(0.2).add(calcite.mul(0.16)).add(meal.mul(0.063)), float(0.19), pyrite)
    this.normalNode = heightNormal(meal.mul(0.00016).add(grain.mul(0.000038)).sub(calcite.mul(0.00009)).add(pyrite.mul(0.00011)))
  }
}
