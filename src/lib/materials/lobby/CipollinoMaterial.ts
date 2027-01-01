import type {StonePart} from './ashlar.ts'

import hsl from 'okhsl'
import {color, float, mix} from 'three/tsl'

import {bandBy} from '../walls/localWallPlane.ts'
import cipollino from './cipollino.ts'
import LobbyFinish from './LobbyFinish.ts'

/** Bookmatched cipollino panels in a setting of verde antico with twin brass fillets. */
export default class CipollinoMaterial extends LobbyFinish {
  constructor(part: StonePart = 'slabs') {
    super(part === 'trim' ? 'Verde antico' : 'Sieve')
    this.roughness = 0.39
    const {band, chalk, curl, dust, dy, filament, halo, ink, mica, normal, rise, salt, seam, shoulder, strength, surround, tint} = cipollino(part)
    const jade = color(hsl.integer(172, 29, 66))
    const mist = color(hsl.integer(108, 13, 86))
    const reed = color(hsl.integer(168, 30, 50))
    const field = mix(mix(mist, jade, tint), reed, mica.mul(0.36).add(ink.mul(0.2)))
    const dark = mix(color(hsl.integer(169, 31, 35)), color(hsl.integer(163, 24, 53)), tint.mul(0.74)).mul(mica.mul(-0.49).add(1))
    let stone = mix(field, dark, surround)
    stone = mix(stone.mul(chalk.add(1)), color(hsl.integer(100, 11, 92)), salt.mul(surround.mul(-0.56).add(1)))
    stone = stone.mul(dust.add(1).sub(seam.mul(0.49)).sub(shoulder.mul(0.36)))
    // The two brass wires sit in dark chases; a much smaller single line returns along the baseboard and door plinths.
    const inlay = (extra: number) => (part === 'trim' ? bandBy(rise.sub(0.175), 0.009 + extra, dy) : bandBy(band.sub(0.044), 0.011 + extra, dy).add(bandBy(band.sub(0.076), 0.0045 + extra, dy)))
    const brass = inlay(0)
    const chase = inlay(0.002).sub(brass)
    stone = stone.mul(chase.mul(-0.48).add(1))
    const polishedEdge = inlay(-0.0016).oneMinus()
    const metal = color(0xF5_CE_75).mul(dust.mul(1.1).add(polishedEdge.mul(0.14)).add(1))
    this.colorNode = mix(stone, metal, brass)
    this.roughnessNode = float(0.42).add(filament.x.mul(0.1)).add(dust).add(seam.mul(0.33)).sub(surround.mul(0.09)).sub(brass.mul(0.035)).clamp(0.23, 0.85)
    this.metalnessNode = brass.mul(0.54)
    this.normalNode = normal(dust.mul(0.000075).add(halo.mul(strength).mul(0.00008)).add(curl.y.mul(0.00048)))
  }
}
