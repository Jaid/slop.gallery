import {color, float, mix} from 'three/tsl'

import {heightNormal, insideBy} from '../filters.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import cipollino from './cipollino.ts'
import layout from './layout.ts'
import LobbyFinish from './LobbyFinish.ts'

/** A second polish on the same bookmatched slabs. Resolve the mica into ribbons, with a rusty rind where it meets the milkier calcite. */
export default class VerdelloMaterial extends LobbyFinish {
  constructor() {
    super('Verdello', 0.27)
    const {band, chalk, curl, detail, dust, dy, filament, halo, ink, layer, lode, mica, normal, rise, salt, seam, shoulder, strength, surround, tint} = cipollino('slabs')
    const {casing, edge} = layout()
    const celadon = mix(color(0xF1_F2_DD), color(0x8D_BB_A4), tint)
    const rind = bandBy(lode.sub(0.353), 0.024, lode.fwidth().max(0.038)).mul(detail(0.023))
    const water = layer.mul(44).add(lode.mul(3.1))
    const ripple = water.sin().mul(0.5).add(0.5).mul(detail(0.06))
    const leaf = mica.mul(0.374).add(ink.mul(0.148)).add(ripple.mul(mica).mul(0.206)).clamp()
    const jade = mix(celadon, color(0x36_7D_69), leaf)
    const oxide = mix(jade, color(0xAE_75_39), rind.mul(strength).mul(0.59))
    const veins = mix(oxide, color(0xFF_FC_EE), lode.negate().smoothstep(0.27, 0.6).mul(0.56))
    // Run the frame and wires back around the openings, including the little return under each sill.
    const jamb = casing.sub(0.117)
    const dw = jamb.fwidth().max(0.00001)
    const dark = surround.max(insideBy(jamb, dw))
    const border = mix(color(0x13_36_30), color(0x56_7A_63), tint).mul(leaf.mul(-0.74).add(1))
    const stone = mix(veins, border, dark).mul(chalk.mul(1.23).add(1))
    const crystal = mix(stone, color(0xFF_FC_E9), salt.mul(dark.mul(-0.756).add(1.38)).clamp())
    const wire = band.min(float(5.25).sub(rise)).max(jamb.negate()).sub(0.047)
    const span = wire.fwidth().max(dy.mul(0.35))
    const quirk = (extra: number) => bandBy(wire, 0.015 + extra, span).add(bandBy(wire.sub(0.042), 0.005 + extra, span))
    const brass = quirk(0)
    const hollow = quirk(0.006).sub(brass)
    const bead = wire.div(0.015).clamp(-1, 1).pow2().oneMinus().mul(detail(0.034))
    const glint = wire.add(0.005).abs().smoothstep(0, 0.007).oneMinus().mul(detail(0.019))
    const metal = mix(color(0xD5_9D_48), color(0xFF_DE_83), bead.mul(0.55).add(0.38)).mul(glint.mul(0.78).add(1))
    const shade = edge.smoothstep(0, 0.145).mul(0.26).add(0.74)
    const face = crystal.mul(dust.add(1).sub(seam.mul(0.57)).sub(shoulder.mul(0.42)).sub(hollow.mul(0.63)))
    this.colorNode = mix(face, metal, brass).mul(shade)
    this.metalnessNode = brass.mul(0.56)
    this.roughnessNode = mix(float(0.297).add(leaf.mul(0.14)).add(filament.y.mul(0.07)).sub(salt.mul(0.1)).add(seam.mul(0.34)), float(0.31), brass).add(dust.mul(brass.oneMinus())).clamp(0.21, 0.85)
    const grain = dust.mul(0.000094).add(halo.mul(strength).mul(0.00017)).add(curl.y.mul(0.0004))
    this.normalNode = mix(normal(grain), heightNormal(bead.mul(0.0039)), brass).normalize()
  }
}
