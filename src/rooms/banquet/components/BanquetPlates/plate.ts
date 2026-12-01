import type {ProfilePoint} from '#src/lib/gallery/RevolvedProfileGeometry.ts'

import {atan, color, float, mix, positionGeometry} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {banquetPlate} from '#src/lib/gallery/banquet.ts'
import RevolvedProfileGeometry from '#src/lib/gallery/RevolvedProfileGeometry.ts'
import {inside, line} from '#src/lib/materials/filters.ts'

const {radius, wellHeight, wellRadius} = banquetPlate
const lip: ReadonlyArray<ProfilePoint> = [[wellRadius, wellHeight], [0.182, 0.013], [0.199, 0.021], [0.213, 0.025], [radius - 0.002, 0.026], [radius, 0.025], [radius, 0.023]]

/** Only the sloping rim needs triangles for contact. The flat well has a single cylinder, so a rounded foot can’t tip into seams between triangles. */
export function plateRimCollider() {
  const coarse = new RevolvedProfileGeometry(lip, {sides: 32})
  const args = colliderGeometry(coarse)
  coarse.dispose()
  return args
}

/** Cross-section of the porcelain, from the well over the rolled lip and back under the foot ring. */
export function plateGeometry(sides: number) {
  return new RevolvedProfileGeometry([
    [0, wellHeight],
    ...lip,
    [0.214, 0.021],
    [0.198, 0.017],
    [0.179, 0.008],
    [0.115, 0.005],
    [0.112, 0],
    [0.108, 0],
    [0.106, 0.004],
    [0, 0.004],
  ], {sides})
}

/** An ivory service with a band of celadon, a little gilt trellis fired into it and fine gold hairlines. */
export class ChargerGlaze extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.2})
    const p = positionGeometry
    const r = p.xz.length()
    const band = inside(r.sub(0.209).abs().sub(0.007))
    const wave = atan(p.x, p.z).mul(36).cos().mul(0.0038)
    const offset = r.sub(0.209)
    const gilt = line(r.sub(0.22), 0.0014).max(line(r.sub(0.198), 0.0007)).max(line(offset.sub(wave), 0.00055).max(line(offset.add(wave), 0.00055)).mul(band))
    this.colorNode = mix(mix(color(0xFA_F0_D9), color(0x35_77_76), band), color(0xDC_B3_66), gilt)
    this.metalnessNode = float(0.5).mul(gilt)
  }
}
