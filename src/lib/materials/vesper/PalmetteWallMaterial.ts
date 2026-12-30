import {color, mix, modelPosition, mx_cell_noise_vec3, mx_noise_float, texture, vec2} from 'three/tsl'

import {insideBy, visibleDetail} from '#src/lib/materials/filters.ts'
import {turn} from '#src/lib/materials/sdf.ts'
import {bandBy} from '#src/lib/materials/walls/localWallPlane.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import pixelField from '../pixelFields/index.ts'
import {fieldBottom, fieldTop} from './field.ts'
import {columns, radius, repeat, rows, step} from './palmettes.ts'
import WallFinish from './WallFinish.ts'

/** Water gilding over modeled gesso on veils of green lime plaster. */
export default class PalmetteWallMaterial extends WallFinish {
  constructor() {
    super('Vesper • palmettes')
    const {p, pixel, side} = this.wall
    const {wash, grit, fleck, scumble, shift} = this.grain
    const press = pixelField('palmettes', {
      anisotropy: graphicsProfile.surfaceAnisotropy,
      blank: [128, 128, 90, 0],
      height: rows,
      width: columns,
    })
    const at = p.add(shift.mul(0.78)).sub(vec2(radius, fieldBottom + 0.08))
    const uv = at.div(vec2(radius * 2, repeat))
    const mark = texture(press, uv).grad(uv.dFdx().mul(1.43), uv.dFdy().mul(1.43))
    const slope = mark.rg.mul(255).sub(128).div(127)
    // The boss of every fan gets its own stone. Inside a 7 cm circle no shingle overlaps its neighbor, so we can sample the grid directly.
    const row = at.y.div(step).round()
    const column = at.x.div(radius * 2).sub(0.5).add(row.mul(0.5))
    const hub = vec2(column.sub(column.round()).mul(radius * 2), at.y.sub(row.mul(step))).length()
    const die = mx_cell_noise_vec3(vec2(column.round(), row).add(modelPosition.xz.mul(32)))
    const near = visibleDetail(pixel, 0.065)
    const gem = hub.smoothstep(0.016, 0.021).oneMinus().mul(die.x.smoothstep(0.52, 0.65)).mul(near)
    const stone = mix(color(0x10_45_4A), color(0x8B_36_16), die.y.smoothstep(0.67, 0.71)).mul(grit.add(1.13))
    // Sharp traces of the trowel through the softer clouds, their crossing sweeps polished to different degrees.
    const pass = (angle: number, size: number) => mx_noise_float(turn(p.add(shift.mul(6)), angle).mul(vec2(size, size * 4.7))).add(grit.mul(0.52)).smoothstep(-0.02, 0.13)
    const lime = pass(0.47, 1.7).sub(pass(-0.78, 2.4))
    const tone = wash.mul(0.7).add(lime.mul(0.115)).add(grit.mul(0.23)).add(fleck.mul(0.11)).add(0.48).clamp()
    const stucco = mix(color(0x0F_39_2E), color(0x54_91_71), tone)
    const ground = mix(stucco.mul(mark.b.mul(1.22).add(0.24)), stone, gem)
    // A twist of gold cord and little seed pearls on the two horizontal bands. Leave a plain stop before each return.
    const h = p.y.sub((fieldBottom + fieldTop) / 2).abs().sub((fieldTop - fieldBottom) / 2 + 0.065)
    const phase = p.x.mul(10 * Math.PI)
    const thread = h.abs().sub(phase.sin().abs().mul(0.019))
    const cord = bandBy(thread, 0.00225, pixel)
    const pearl = insideBy(vec2(phase.cos().mul(0.03), h).length().sub(0.0065), pixel)
    const braid = cord.max(pearl).mul(side.smoothstep(0.098, 0.115)).mul(visibleDetail(pixel, 0.053))
    this.finish({
      braid,
      ground,
      slope,
      gold: mark.a.mul(wash.mul(0.29).add(grit.mul(0.24)).add(0.94).clamp()).mul(gem.oneMinus()),
      gloss: scumble.mul(0.22).add(lime.mul(0.083)).add(mark.b.mul(-0.11)).add(0.48).sub(gem.mul(0.14)),
      dado: stucco.mul(0.56),
      border: mix(stucco.mul(0.31), color(0x1C_32_27), 0.53),
    })
  }
}
