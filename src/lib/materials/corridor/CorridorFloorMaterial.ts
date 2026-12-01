import {color, float, max, mix, mx_cell_noise_vec3, mx_noise_float, positionWorld, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {corridorHall} from '#src/lib/gallery/corridorHall.ts'

import {heightNormal, inside, insideBy, line, visibleDetail} from '../filters.ts'
import {lightIndoors} from '../lights/index.ts'
import {corridorJointDistance, surveyInlay} from './hallFinish.ts'

/** A dark terrazzo runner between paler standing lanes. The brass is flush inlay, not geometry over the walking surface. */
export default class CorridorFloorMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      envMapIntensity: 0.48,
      roughness: 0.52,
    })
    const {meridian, north, south, window, x} = corridorHall
    const across = positionWorld.x.sub(x).toVar('meridianAcross')
    const along = positionWorld.z
    const plan = vec2(across, along)
    const pixel = max(across.fwidth(), along.fwidth())
    // Cast chips vary in shape, shift and size. They fit inside their own cells, so no neighborhood search or edge discontinuity is needed.
    const scale = 54
    const grid = plan.mul(scale).toVar('terrazzoGrid')
    const seed = mx_cell_noise_vec3(grid).toVar('chipSeed')
    const q = grid.fract().sub(0.5).sub(seed.xy.sub(0.5).mul(0.25)).toVar('chipPoint')
    const cut = q.x.add(q.y.mul(seed.x.sub(0.5))).abs().max(q.y.sub(q.x.mul(seed.y.sub(0.5))).abs().mul(1.13))
    const corners = q.abs().x.add(q.abs().y).mul(0.69)
    const chipDistance = cut.max(corners).sub(seed.z.mul(0.19).add(0.066))
    const chips = insideBy(chipDistance, pixel.mul(scale)).mul(visibleDetail(pixel, 0.03)).toVar('terrazzoChips')
    const mineral = mx_noise_float(plan.mul(18)).mul(0.16).add(0.88)
    const margin = inside(across.abs().negate().add(1.17))
    const tint = mix(color('#344643'), color('#7e796d'), margin)
    const stone = mix(tint.mul(mineral), mix(color('#9b9177'), color('#5a756e'), mineral.sub(0.82).mul(4).saturate()), chips.mul(0.7))
    const rails = line(across.abs().sub(1.17), 0.013).max(line(across.abs().sub(1.235), 0.006))
    const thresholds = line(along.sub(north + 0.12), 0.023).max(line(along.sub(south - 0.12), 0.023))
    const windowJoint = line(along.sub(window), 0.012).mul(inside(float(1.235).sub(across)))
    const hub = vec2(across.div(1.13), along.sub(meridian).div(2.42))
    const rose = surveyInlay(hub)
    const inlay = rails.max(thresholds).max(windowJoint).max(rose)
    const toe = across.abs().sub(1.6).smoothstep(0, 0.29)
    const pilaster = corridorJointDistance(along).smoothstep(0.12, 0.41).oneMinus().mul(across.abs().smoothstep(1.16, 1.66))
    const contact = toe.mul(0.3).max(pilaster.mul(0.44)).oneMinus()
    const field = mix(stone, stone.mul(0.62), inside(hub.length().sub(0.98)).mul(0.68)).mul(contact)
    this.colorNode = mix(field, color('#b88d53').mul(mineral), inlay)
    this.roughnessNode = mix(margin.mul(0.14).add(0.32).add(chips.mul(0.12)), float(0.33), inlay)
    this.metalnessNode = inlay.mul(0.67)
    this.normalNode = heightNormal(chips.mul(0.00018))
    lightIndoors(this)
  }
}
