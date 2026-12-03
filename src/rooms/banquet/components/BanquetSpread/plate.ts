import hsl from 'okhsl'
import {atan, color, float, mix, normalLocal, positionLocal} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {colliderGeometry} from '#src/lib/gallery/architecture.ts'
import {servingPlate} from '#src/lib/gallery/banquet.ts'
import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'
import {line} from '#src/lib/materials/filters.ts'

import {ring} from '../../food/surfaces.ts'

const {bed, radius, well} = servingPlate
const lip = 0.026
const lathe = (section: ReadonlyArray<readonly [number, number]>, sides: number) => latticeGeometry(section.map(([r, y]) => ring(sides, a => ({position: [r * Math.sin(a), y, r * Math.cos(a)]}))), {
  start: {position: [0, section[0][1], 0]},
  end: {position: [0, section.at(-1)![1], 0]},
})

/** Bone china with a flat well, a turned-up rim, a rolled edge and a low foot ring. */
export const plateGeometry = (detail = 1) => lathe([
  [well, bed],
  [well + 0.008, bed + 0.0007],
  [0.19, 0.021],
  [radius - 0.004, lip],
  [radius - 0.0015, lip],
  [radius, lip - 0.0016],
  [radius - 0.001, lip - 0.0036],
  [0.19, 0.016],
  [0.15, 0.0058],
  [0.104, 0.005],
  [0.102, 0.001],
  [0.101, 0],
  [0.097, 0],
  [0.095, 0.0046],
], 64 * detail)

/** A coarser lathe for contact, with the same level well and raised rim in every graphics mode. */
export function plateCollision() {
  const geometry = lathe([[well, bed], [radius, lip], [radius, lip - 0.004], [well, 0.005]], 32)
  const collision = colliderGeometry(geometry)
  geometry.dispose()
  return collision
}

/** Two interlaced gilt waves inside a cobalt ribbon, like the blue and gold of the room’s paneling. */
export function porcelain() {
  const material = new MeshStandardNodeMaterial({roughness: 0.25})
  const p = positionLocal
  const r = p.xz.length()
  const top = normalLocal.y.smoothstep(0.1, 0.7)
  const band = line(r.sub(0.194), 0.0065).mul(top)
  const wave = atan(p.x, p.z).mul(22).sin().mul(0.0034)
  const loops = line(r.sub(0.194).sub(wave), 0.00055).max(line(r.sub(0.194).add(wave), 0.00055)).mul(band)
  const gilding = line(r.sub(0.184), 0.00085).max(line(r.sub(radius - 0.003), 0.0011)).mul(top).max(loops)
  material.colorNode = mix(mix(color(hsl.integer(97, 28, 91)), color(hsl.integer(248, 67, 37)), band), color(hsl.integer(82, 71, 74)), gilding)
  material.metalnessNode = gilding.mul(0.58)
  material.roughnessNode = float(0.25).sub(gilding.mul(0.04))
  return material
}
