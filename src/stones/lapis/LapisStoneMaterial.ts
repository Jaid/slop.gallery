import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, mx_noise_vec3, mx_worley_noise_float, positionGeometry, rotate, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'
import {getStudioEnvironment} from '#src/lib/materials/studioEnvironment.ts'

import {cellRandom} from '../lib/cells.ts'
import {boxDistance, randomTurn} from '../lib/crystals.ts'
import {inclusion, stoneFootprint} from '../lib/stoneDetail.ts'

/** Lapis lazuli: lazurite blue enclosing chalky islands of calcite and little brass-yellow cubes of pyrite. Only the pyrite takes a metallic highlight. */
export default class LapisStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      envMap: getStudioEnvironment(),
      envMapIntensity: 0.56,
      roughness: 0.23,
    })
    this.name = 'Lapis lazuli'
    const p = positionGeometry
    const pixel = stoneFootprint()
    const q = rotate(p, vec3(0.18, 0.51, 0.38))
    const fold = q.add(mx_noise_vec3(q.mul(1.7)).mul(0.13)).mul(vec3(1.7, 5.2, 2.4))
    const lazurite = mx_noise_float(fold).add(mx_noise_float(q.mul(14)).mul(0.3)).smoothstep(-0.56, 0.58)
    const grit = mx_noise_float(p.mul(98)).mul(visibleDetail(pixel, 0.01))
    const ribbon = mx_noise_float(fold.mul(0.65).add(12)).abs().add(mx_noise_float(p.mul(17)).mul(0.11)).add(grit.mul(0.04))
    // The seams pinch out, then open into white coarsely recrystallized pockets.
    const pockets = mx_noise_float(q.mul(2.4).add(3)).smoothstep(-0.22, 0.48)
    const crystal = mx_worley_noise_float(q.mul(58), 0.9, 1).sub(0.5).mul(visibleDetail(pixel, 0.017))
    const calcite = ribbon.add(crystal.mul(0.072)).sub(pockets.pow2().mul(0.17)).smoothstep(-0.008, 0.035).oneMinus().mul(pockets.smoothstep(0.12, 0.45))
    const blue = mix(color(hsl.integer(281, 77, 18)), color(hsl.integer(267, 91, 48)), lazurite)
    const host = mix(blue, color(hsl.integer(88, 18, 84)).mul(crystal.mul(0.46).add(0.94)), calcite).mul(grit.mul(0.1).add(1))
    // Even the largest turned cube fits its cell: the half diagonal is < 0.30 cells.
    const spacing = 0.045
    const {cell, offset, random} = inclusion(q.div(spacing), 0.4)
    const local = randomTurn(offset, cellRandom(cell, 2))
    const half = random.y.mul(0.13).add(0.044)
    const distance = boxDistance(local, vec3(half, half.mul(0.82), half)).mul(spacing)
    const ore = ribbon.smoothstep(0.12, 0.38).oneMinus().mul(pockets).mul(0.88).add(0.12)
    const pyrite = mix(ore.mul(0.012), insideBy(distance, pixel).mul(float(random.x.lessThan(ore))), visibleDetail(pixel, 0.019))
    this.colorNode = mix(host, color(hsl.integer(91, 69, 76)), pyrite)
    this.metalnessNode = pyrite
    this.roughnessNode = float(0.21).add(calcite.mul(0.11)).sub(pyrite.mul(0.085))
    this.normalNode = heightNormal(grit.mul(0.00006).add(pyrite.mul(0.00012)))
  }
}
