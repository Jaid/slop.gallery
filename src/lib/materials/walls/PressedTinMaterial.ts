import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_float, mx_noise_float, roughness, texture, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {graphicsProfile} from '../../rendering/graphicsMode.ts'
import MaterialOutputsNode from '../../rendering/MaterialOutputsNode.ts'
import {visibleDetail} from '../filters.ts'
import {createTinDie, halfSheet} from './tinDie.ts'
import {wallPlane} from './wallPlane.ts'

/** Pressed pewter-colored tin: an eight-petal boss in a canted frame, with a satin patina polished off the high work. */
export default class PressedTinMaterial extends MeshStandardNodeMaterial {
  private readonly die = createTinDie(graphicsProfile.surfaceAnisotropy)

  constructor() {
    super({
      name: 'Rosette pressed tin',
      roughness: 0.55,
      metalness: 0.7,
    })
    const {p, pixel, normal} = wallPlane()
    const grid = p.div(halfSheet * 2)
    const sheet = mx_cell_noise_float(grid)
    const local = grid.fract().sub(0.5)
    // Let the sampler filter the unfolded coordinates, even across a fold. The slope reverses on the return stroke.
    const press = texture(this.die, grid.mul(2).add(1))
    const slope = press.rg.mul(255).sub(128).div(127).mul(local.sign())
    const tarnish = mx_noise_float(p.mul(4.1)).add(mx_noise_float(p.mul(21)).mul(0.28))
    const scuffs = mx_noise_float(p.mul(vec2(18, 430)).add(sheet.mul(43))).mul(visibleDetail(pixel, 0.004))
    const rub = press.b.mul(0.93).add(tarnish.mul(0.23)).add(sheet.mul(0.13)).add(0.12).clamp(0, 1)
    this.colorNode = mix(color(hsl.integer(240, 12, 42)), color(hsl.integer(84, 10, 74)), rub).mul(scuffs.mul(0.07).add(1))
    this.roughnessNode = float(0.66).sub(rub.mul(0.23)).add(scuffs.mul(0.05))
    this.metalnessNode = rub.mul(0.39).add(0.46)
    this.normalNode = normal(slope, tarnish.mul(0.00048).add(scuffs.mul(0.000045)))
    // The aged sheets return broad highlights, not legible mirror images of the pictures and white trim against them.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }

  override dispose() {
    this.die.dispose()
    super.dispose()
  }
}
