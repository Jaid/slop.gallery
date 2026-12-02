import {color, float, mix, mx_noise_float, mx_noise_vec3, positionGeometry, select, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {inclusionCell, stoneFootprint, stoneGrain} from '../lib/stoneField.ts'
import {ammonoid} from './ammonoid.ts'

/** A dark, honed bed of marine limestone cut through cream calcite shells and the mud that filled their chambers. */
export default class FossilLimestoneStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.48})
    this.name = 'Ammonoid limestone'
    const p = positionGeometry
    const footprint = stoneFootprint()
    const mud = mx_noise_float(p.mul(4.3).add(13)).toVar()
    const grain = stoneGrain(p, footprint, 0.006)
    const fines = stoneGrain(p.add(2), footprint, 0.0019)
    const speckle = stoneGrain(p.add(3), footprint, 0.021)
    const silt = stoneGrain(vec3(p.x.mul(0.27), p.y.add(p.x.mul(0.11)), p.z.mul(0.32)).add(10), footprint, 0.045)
    const mudstone = mix(color(0x4A_40_39), color(0x72_6A_60), mud.mul(0.48).add(silt.mul(0.33)).add(0.54).clamp())
    const cement = speckle.add(grain.mul(0.48)).smoothstep(0.05, 0.57)
    const host = mix(mudstone, color(0xA7_9A_88), cement.mul(0.29)).mul(grain.mul(0.36).add(fines.mul(0.16)).add(1))
    // A continuous warp breaks up the bedding grid; shells tend to lie in the same plane but tip and turn within it.
    const spacing = 0.46
    const bed = p.add(mx_noise_vec3(p.mul(2.4)).mul(0.13)).add(vec3(0.18, 0.08, 0.03)).toVar()
    const cell = inclusionCell(bed.div(spacing), 0.12, 51)
    const tilt = cell.traits.y.sub(0.5).mul(1.35).toVar()
    const azimuth = cell.traits.z.mul(Math.PI * 2).toVar()
    const tilted = vec3(cell.offset.x.mul(tilt.cos()).add(cell.offset.z.mul(tilt.sin())), cell.offset.y, cell.offset.z.mul(tilt.cos()).sub(cell.offset.x.mul(tilt.sin()))).toVar()
    // Some lie almost flat on the bedding; others tumbled before burial. Cuts at right angles reveal different whorls.
    const roll = select(cell.traits.y.greaterThan(0.56), azimuth.sin().mul(0.26).add(Math.PI / 2), azimuth.sin().mul(0.27)).toVar()
    const y = tilted.y.mul(roll.cos()).add(tilted.z.mul(roll.sin())).toVar()
    const z = tilted.z.mul(roll.cos()).sub(tilted.y.mul(roll.sin()))
    const size = cell.traits.x.mul(0.085).add(0.355).toVar()
    const local = vec3(tilted.x.mul(azimuth.cos()).sub(y.mul(azimuth.sin())), tilted.x.mul(azimuth.sin()).add(y.mul(azimuth.cos())), z).div(size)
    const visible = visibleDetail(footprint, 0.025)
    const cut = ammonoid(local, footprint.div(size.mul(spacing)).min(0.072), cell.traits.x.mul(8).floor().add(16)).mul(visible).toVar()
    // Small curved shell fragments in the mud between the larger fossils.
    const hashSpacing = 0.043
    const chips = inclusionCell(p.div(hashSpacing), 0.16, 61)
    const arc = chips.offset.add(vec3(0, 0.12, 0)).mul(vec3(1, 1.1, 2.3)).length().sub(0.24).abs().sub(0.042)
    const fragment = insideBy(arc, footprint.div(hashSpacing)).mul(chips.offset.y.greaterThan(0.003).and(chips.traits.x.greaterThan(0.68)).toFloat())
      .mul(visibleDetail(footprint, 0.016)).toVar()
    const limestone = mix(host, color(0xC0_AD_8E), fragment.mul(0.55))
    const spar = mix(color(0x6C_5A_48), color(0xB1_93_6E), grain.add(mud.mul(0.33)).smoothstep(-0.49, 0.56))
    const fill = mix(limestone, spar, cut.x.mul(0.74))
    const shell = mix(color(0xCA_B0_88), color(0xF5_E5_C8), grain.mul(0.5).add(0.56).clamp())
    const calcite = cut.y.max(cut.z.mul(0.91)).toVar()
    this.colorNode = mix(fill, shell, calcite)
    this.roughnessNode = float(0.47).sub(cut.x.mul(0.12)).sub(calcite.mul(0.05)).add(grain.mul(0.09))
    this.normalNode = heightNormal(grain.mul(0.00015).add(fines.mul(0.00006)).add(calcite.mul(0.00014)).add(fragment.mul(0.00009)))
  }
}
