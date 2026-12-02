import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'
import getStudioEnvironment from '#src/lib/materials/getStudioEnvironment.ts'

import {cellRandom} from '../lib/cells.ts'
import {boxDistance, randomTurn} from '../lib/crystals.ts'
import {pixelSpan, stoneGrain} from '../lib/solidDetail.ts'

/** Lapis lazuli: ultramarine lazurite intergrown with smoky white calcite. The brassy sections through cubes of pyrite are flush with the polish; only they reflect light as metal. */
export default class LapisStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    // The gallery’s dim environment would turn the pyrite black. Borrow the softboxes the gallery steel reflects.
    super({
      envMap: getStudioEnvironment(),
      envMapIntensity: 0.58,
      roughness: 0.19,
    })
    this.name = 'Lapis lazuli'
    const p = positionGeometry
    const footprint = pixelSpan()
    const grain = stoneGrain(footprint, 240)
    // Calcite gathers in ragged lenses along the folds; the lean rock on their margins is a faded denim blue.
    const foliation = p.y.add(p.z.mul(0.36)).add(mx_noise_float(p.mul(1.7)).mul(0.13))
    const chips = stoneGrain(footprint, 32)
    const lens = mx_noise_float(vec3(p.x.mul(2.7), foliation.mul(14), p.z.mul(3.2))).add(chips.mul(0.28)).add(grain.mul(0.13))
    const calcite = lens.smoothstep(0.43, 0.6)
    const cloud = mx_noise_float(p.mul(4.5).add(3)).add(chips.mul(0.24)).smoothstep(-0.65, 0.62)
    const blue = mix(color(hsl.integer(275, 73, 21)), color(hsl.integer(268, 83, 43)), cloud)
    const stone = mix(mix(blue, color(hsl.integer(257, 46, 56)), lens.smoothstep(0.17, 0.48).mul(0.62)), color(hsl.integer(93, 14, 80)), calcite)
    // One randomly turned cube per cell. Even the largest cube’s circumsphere fits within the jitter margin,
    // so only the containing cell needs sampling. Reflect its axes across the diagonal plane so a flat cut never skims an entire layer.
    const lattice = p.sub(p.dot(vec3(2 / 3))).div(0.019)
    const cell = lattice.floor()
    const random = cellRandom(cell, 1)
    const offset = lattice.fract().sub(cellRandom(cell).sub(0.5).mul(0.34).add(0.5))
    const local = randomTurn(offset, cellRandom(cell, 2))
    const ore = lens.smoothstep(-0.15, 0.26).mul(calcite.oneMinus()).mul(0.65).add(0.35)
    const size = random.x.mul(0.12).add(0.068).mul(ore)
    const detail = visibleDetail(footprint, 0.008)
    const pyrite = insideBy(boxDistance(local, vec3(size)), pixelSpan(lattice)).mul(detail)
    // Distant grains leave just a trace of brass dust, not a surface covered in metallic highlights.
    this.colorNode = mix(stone.mul(grain.mul(0.14).add(1)), color(hsl.integer(85, 50, 81)), pyrite.add(detail.oneMinus().mul(0.02).mul(ore.pow(3))))
    this.metalnessNode = pyrite
    this.roughnessNode = float(0.19).add(calcite.mul(0.13)).sub(pyrite.mul(0.09)).add(grain.mul(0.035))
    this.normalNode = heightNormal(grain.mul(0.00005).sub(calcite.mul(0.00006)).add(pyrite.mul(0.000055)))
  }
}
