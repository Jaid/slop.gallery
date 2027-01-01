import {color, float, mix, vec2} from 'three/tsl'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import {foldedPrint} from './FoldedDamask.ts'
import grain from './grain.ts'
import WallFinish from './WallFinish.ts'
import wallLayout from './wallLayout.ts'

/** Two shades of bullion couched into shot silk. Same cartoon as the old paper, but with a cord around the fruit, a cut garnet lattice and a thin shadow under the raised edges. */
export default class Brocade extends WallFinish {
  constructor() {
    super({
      name: 'Madder brocade',
      envMapIntensity: 0.48,
    })
    const {edge, p, pixel, shade} = wallLayout()
    const read = grain(p)
    const dye = read(0.68, 0.09)
    const fleck = read(2.27)
    const slub = read(0.67, 6.7)
    // Laid in opposite directions, with little knots along the weft. Keep the two thread counts below Nyquist separately from the cuts.
    const weave = p.mul(vec2(2130, 2600)).add(slub.ba.mul(1.7)).sin()
    const thread = weave.x.mul(0.46).add(weave.y.mul(0.54)).mul(visibleDetail(pixel, 0.00265))
    const dyeLot = dye.b.mul(1.16).add(fleck.b.mul(0.29)).add(slub.b.mul(0.51)).add(0.5).clamp()
    const ground = mix(color(0x38_04_0D), color(0x55_0B_1A), dyeLot)
    const q = p.add(dye.ba.mul(0.0045)).add(fleck.ba.mul(0.0007))
    const {shape, cuts, heart} = foldedPrint(q)
    const fine = visibleDetail(pixel, 0.022)
    const field = visibleDetail(pixel, 0.194)
    const lip = bandBy(shape.add(0.003), 0.0026, pixel)
    const band = bandBy(heart.add(0.0115), 0.002, pixel)
    const cord = bandBy(shape.sub(0.005), 0.0011, pixel).mul(fine)
    const fruit = insideBy(heart.add(0.015), pixel)
    const engraved = insideBy(cuts, pixel).mul(fine)
    const fill = insideBy(shape, pixel).mul(engraved.mul(0.86).oneMinus())
    const threadGold = fill.mul(fruit.mul(0.24).oneMinus()).max(cord)
    // Finish the cut edge with gold piping, leaving the silk plain above the cornice.
    const hem = bandBy(edge.sub(0.023), 0.005, pixel).max(bandBy(edge.sub(0.041), 0.0016, pixel))
    const body = edge.smoothstep(0.044, 0.057)
    const gilt = mix(float(0.3), threadGold, field).mul(body).max(hem)
    const relief = lip.mul(0.72).add(band).sub(bandBy(heart.add(0.0155), 0.0017, pixel)).mul(fine)
    const shine = dyeLot.mul(0.36).add(slub.a.mul(0.63)).add(fleck.a.mul(0.48)).add(relief.mul(0.63)).add(0.21).clamp()
    const metal = mix(color(0x68_3C_21), color(0xB4_86_50), shine)
    const shadow = shape.smoothstep(0, 0.006).oneMinus().mul(fill.oneMinus()).mul(fine)
    const silk = mix(ground, color(0x64_0C_20), fruit.mul(field).mul(body)).mul(shadow.mul(body).mul(-0.28).add(1))
    this.colorNode = mix(silk, metal, gilt).mul(shade).mul(slub.a.mul(0.47).add(thread.mul(0.29)).add(1))
    this.metalnessNode = gilt.mul(0.33)
    this.roughnessNode = mix(float(0.78), shine.mul(-0.18).add(0.54), gilt).add(slub.a.mul(0.15))
    const raised = shape.smoothstep(-0.007, 0.002).oneMinus().sub(engraved.mul(0.39)).add(relief.mul(0.35)).add(cord.mul(0.53))
    this.normalNode = heightNormal(raised.mul(body).add(hem).mul(0.0011).mul(fine).add(slub.a.mul(0.00016)).add(thread.mul(0.000085)))
  }
}
