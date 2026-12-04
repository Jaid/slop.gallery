import hsl from 'okhsl'
import {atan, color, mix, positionGeometry} from 'three/tsl'

import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import RevolvedProfileGeometry from '#src/lib/gallery/RevolvedProfileGeometry.ts'
import {line} from '#src/lib/materials/filters.ts'
import {glazedSurface} from '#src/lib/materials/glazedSurface.ts'

import Plate from '../base/Plate.ts'

const scale = 1.35
const wellRadius = 0.145
/** A porcelain charger on a trimmed foot, with a flat well, a rising shoulder and a rolled lip. */
function plateGeometry(detail: number, wellHeight: number) {
  const plate = new RevolvedProfileGeometry([
    [0, wellHeight],
    [wellRadius, wellHeight],
    [0.155, 0.013],
    [0.17, 0.019],
    [0.181, 0.024],
    [0.188, 0.026],
    [0.19, 0.025],
    [0.19, 0.023],
    [0.181, 0.02],
    [0.153, 0.009],
    [0.115, 0.005],
    [0.114, 0],
    [0.108, 0],
    [0.107, 0.004],
    [0, 0.004],
  ], {sides: 64 * detail})
  return plate.scale(scale, 1, scale)
}
/** Two cobalt fillets, with a chain of little lentils between them and a honey-gold line at the lip. */
function chinaMaterial() {
  const material = glazedSurface(0.21)
  const r = positionGeometry.xz.length().div(scale)
  const wave = atan(positionGeometry.z, positionGeometry.x).mul(36).cos().mul(0.0025)
  const band = r.sub(0.173)
  const china = color(hsl.integer(93, 26, 94))
  const ink = color(hsl.integer(245, 58, 34))
  const linked = line(band.add(wave), 0.00055).max(line(band.sub(wave), 0.00055))
  material.colorNode = mix(mix(china, ink, linked.max(line(r.sub(0.167), 0.0008)).max(line(r.sub(0.179), 0.0014))), color(hsl.integer(79, 68, 61)), line(r.sub(0.186), 0.0011))
  return material
}

export default class CobaltChainPlate extends Plate {
  readonly id = 'cobalt-chain'
  // The revolved profile is specified at the middle of a polygon side. Low detail has the furthest corners.
  readonly radius = 0.19 * scale / Math.cos(Math.PI / 64)
  readonly title = 'Cobalt chain porcelain'
  readonly wellRadius = wellRadius * scale

  constructor() {
    super(0.114 * scale, 0.026)
  }

  createModel(detail = 1) {
    return new PickupModel([{
      name: 'cobalt-porcelain',
      geometry: plateGeometry(detail, this.wellHeight),
      material: chinaMaterial(),
    }])
  }
}
