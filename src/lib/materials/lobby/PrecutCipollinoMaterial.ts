import type {StonePart} from './ashlar.ts'

import hsl from 'okhsl'
import {color, float, mix} from 'three/tsl'

import {bandBy} from '../walls/localWallPlane.ts'
import {ashlar} from './ashlar.ts'
import LobbyWallMaterial from './base/LobbyWallMaterial.ts'
import bookmatched from './bookmatched.ts'
import cipollino from './cipollino.ts'
import grain from './grain.ts'
import {setting} from './order.ts'

/**
 * The bookmatched cipollino and verde antico of {@link CipollinoMaterial} in the same broad bands, at a fraction of its cost: three lookups of noise in space and four reads of small tiles instead of twelve lookups of noise.
 */
export default class PrecutCipollinoMaterial extends LobbyWallMaterial {
  constructor(part: StonePart) {
    super('Precut cipollino')
    const leaves = bookmatched(part)
    const slab = ashlar(part, leaves.bond, {
      gap: 0.004,
      bevel: 0.0035,
      depth: 0.0007,
    })
    const {detail, normal, pick, pixel, seam, shoulder} = slab
    const {dust, grit, sand} = grain(slab.wall)
    const {chalk, fissure, lode, strength, threads, tone} = cipollino(leaves.cut(slab), {
      grit,
      pixel,
      sand,
    })
    const mica = lode.smoothstep(0.01, 0.59)
    const ink = bandBy(lode.sub(0.45), 0.036, lode.fwidth().max(0.064)).mul(detail(0.021))
    const tint = pick(4).mul(0.3).add(tone).add(0.34).clamp()
    const mist = color(hsl.integer(108, 13, 86))
    const jade = color(hsl.integer(172, 29, 66))
    const reed = color(hsl.integer(168, 30, 50))
    const field = mix(mix(mist, jade, tint), reed, mica.mul(0.36).add(ink.mul(0.2)))
    const dark = mix(color(hsl.integer(169, 31, 35)), color(hsl.integer(163, 24, 53)), tint.mul(0.74)).mul(mica.mul(-0.49).add(1))
    const path = fissure().toVar()
    const thread = bandBy(path, 0.0022, pixel.mul(1.6).max(0.0009)).mul(detail(0.026))
    const halo = path.smoothstep(0, 0.05).oneMinus().mul(strength).toVar()
    const salt = halo.mul(0.31).add(thread.mul(strength).mul(0.62)).add(threads.mul(0.37)).min(1)
    const {inlay, surround} = setting(part)
    let face = mix(field, dark, surround)
    face = mix(face.mul(chalk.add(1)), color(hsl.integer(100, 11, 92)), salt.mul(surround.mul(-0.56).add(1)))
    face = face.mul(dust.add(1).sub(seam.mul(0.49)).sub(shoulder.mul(0.36)))
    // The two brass wires sit in dark chases; a much smaller single line returns along the baseboard and door plinths.
    const brass = inlay()
    face = face.mul(inlay(0.002).sub(brass).mul(-0.48).add(1))
    const metal = color(0xF5_CE_75).mul(dust.mul(1.1).add(inlay(-0.0016).oneMinus().mul(0.14)).add(1))
    this.colorNode = mix(face, metal, brass)
    this.roughnessNode = float(0.42).add(chalk.mul(0.35)).add(dust).add(seam.mul(0.33)).sub(surround.mul(0.09)).sub(brass.mul(0.035)).clamp(0.23, 0.85)
    this.metalnessNode = brass.mul(0.54)
    this.normalNode = normal(dust.mul(0.000075).add(halo.mul(0.00008)))
  }
}
