import hsl from 'okhsl'
import {atan, color, mix, positionGeometry} from 'three/tsl'

import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {plateWell} from '#src/lib/gallery/banquet.ts'
import RevolvedProfileGeometry from '#src/lib/gallery/RevolvedProfileGeometry.ts'
import {line} from '#src/lib/materials/filters.ts'

import {finish} from './model.ts'

/** A porcelain charger on a trimmed foot, with a flat well, a rising shoulder and a rolled lip. */
export function plateGeometry(detail: number) {
  return new RevolvedProfileGeometry([
    [0, plateWell.height],
    [plateWell.radius, plateWell.height],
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
}

/** The well and shoulder in Rapier, with neither the foot ring nor the fine turn of the lip. Shared by all five settings even in Cinematic. */
export function plateCollision() {
  const surface = new RevolvedProfileGeometry([[0, plateWell.height], [plateWell.radius, plateWell.height], [0.186, 0.026], [0.19, 0.024], [0.19, 0.02], [plateWell.radius, 0], [0, 0]], {sides: 32})
  const collision = colliderGeometry(surface)
  surface.dispose()
  return collision
}

/** Two cobalt fillets, with a chain of little lentils between them and a honey-gold line at the lip. */
export function chinaMaterial() {
  const material = finish(0.21)
  const r = positionGeometry.xz.length()
  const wave = atan(positionGeometry.z, positionGeometry.x).mul(36).cos().mul(0.0025)
  const band = r.sub(0.173)
  const china = color(hsl.integer(93, 26, 94))
  const ink = color(hsl.integer(245, 58, 34))
  const linked = line(band.add(wave), 0.00055).max(line(band.sub(wave), 0.00055))
  material.colorNode = mix(mix(china, ink, linked.max(line(r.sub(0.167), 0.0008)).max(line(r.sub(0.179), 0.0014))), color(hsl.integer(79, 68, 61)), line(r.sub(0.186), 0.0011))
  return material
}
