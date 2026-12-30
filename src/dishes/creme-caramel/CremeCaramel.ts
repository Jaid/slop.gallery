import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'

import hsl from 'okhsl'
import {atan, attribute, color, float, mix, mx_noise_float, positionGeometry} from 'three/tsl'
import {Color, Float32BufferAttribute} from 'three/webgpu'

import disc from '#src/lib/gallery/pickups/disc.ts'
import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import {glazedSurface} from '#src/lib/materials/glazedSurface.ts'

import Dish from '../base/Dish.ts'
import {loft} from '../lib/loft.ts'
import {paint} from '../lib/pigment.ts'

const burntSugar = hsl.integer(43, 87, 30)
const amber = hsl.integer(52, 94, 45)
const honey = hsl.integer(68, 87, 68)
const custard = hsl.integer(85, 76, 80)
const cream = hsl.integer(89, 73, 87)
// The two skins meet under the meniscus.
// Radius, height, flute depth, color, how far the pool has spread and how wet the custard is.
const mold = [
  [0.029, 0.088, 0, cream, 0, 0],
  [0.053, 0.0878, 0.0016, cream, 0, 0],
  [0.06, 0.0866, 0.004, cream, 0, 0],
  [0.063, 0.0845, 0.0049, cream, 0, 0],
  [0.0645, 0.081, 0.0052, cream, 0, 0],
  [0.071, 0.053, 0.0057, cream, 0, 0],
  [0.078, 0.018, 0.0065, custard, 0, 0],
  [0.08, 0.009, 0.0063, custard, 0, 0],
  [0.08, 0.0055, 0.0062, honey, 0, 0.7],
  [0.081, 0.0036, 0.006, burntSugar, 0, 1],
  [0.081, 0.0015, 0.0059, burntSugar, 0, 1],
  [0.079, 0, 0.0058, honey, 0, 0.3],
] as const
const spill = [
  [0.076, 0.0028, 0.004, burntSugar, 0],
  [0.085, 0.0026, 0.0045, burntSugar, 0],
  [0.098, 0.0024, 0, amber, 0.4],
  [0.111, 0.0022, 0, honey, 1],
  [0.112, 0.0013, 0, honey, 1],
  [0.112, 0, 0, honey, 1],
] as const
type Ring = readonly [radius: number, height: number, flute: number, pigment: number, spread: number, wetness?: number]
/** Its `syrup` tells the custard’s shader where it is wet. The pool goes without, as three builds a shader of its own for every set of attributes, even those it never reads. */
function caramelGeometry(rings: ReadonlyArray<Ring>, sides: number) {
  const g = loft(rings, sides, ([radius, y, flute, , pool], u) => {
    const r = radius + flute * Math.cos(10 * u) + pool * (0.003 * Math.cos(u * 3) + 0.002 * Math.sin(u * 5 + 2))
    return [r * Math.sin(u) + pool * 0.004, y, r * Math.cos(u) + pool * 0.003]
  })
  // After the rings, loft adds the two fan centers in profile order.
  const ringAt = (i: number) => rings[i === rings.length * sides ? 0 : Math.min(rings.length - 1, Math.floor(i / sides))]
  const pigment = new Color
  paint(g, (_x, _y, _z, i) => pigment.setHex(ringAt(i)[3]))
  if (ringAt(0)[5] !== undefined) {
    g.setAttribute('syrup', new Float32BufferAttribute(Array.from({length: g.getAttribute('position').count}, (_, i) => ringAt(i)[5] ?? 0), 1))
  }
  return g
}
function custardMaterial() {
  // The glaze is thinnest just above each rounded drip. Its edge need not follow a polygon of the mold.
  const material = glazedSurface(0.3)
  const p = positionGeometry
  const angle = atan(p.x, p.z)
  const drip = angle.mul(5).sub(0.7).cos().max(0).pow(6).mul(angle.cos().mul(0.35).add(0.65))
  const depth = p.y.sub(0.075).add(angle.mul(3).add(1).sin().mul(0.004)).add(drip.mul(0.02))
  const coat = depth.smoothstep(-0.00065, 0.0006)
  const wet = attribute<'float'>('syrup', 'float').max(coat)
  const pore = mx_noise_float(p.mul(930)).smoothstep(0.42, 0.75).mul(wet.oneMinus()).mul(visibleDetail(p.fwidth().length(), 0.0025))
  const caramel = mix(color(honey), mix(color(amber), color(burntSugar), p.y.smoothstep(0.081, 0.0878)), depth.smoothstep(0, 0.005))
  material.colorNode = mix(attribute<'vec3'>('color', 'vec3'), caramel, coat).mul(pore.mul(-0.08).add(1))
  material.roughnessNode = mix(float(0.31), float(0.115), wet).add(pore.mul(0.12))
  material.normalNode = heightNormal(pore.mul(-0.0002).add(coat.mul(0.00055)))
  return material
}

export default class CremeCaramel extends Dish {
  readonly id = 'creme-caramel'
  readonly mass = 0.23
  readonly reach = 0.17
  readonly scales = [0.5, 1, 1.7] as const
  // It stands on its pool, which spreads a little off its middle.
  readonly shapes: ReadonlyArray<PickupShape> = [...disc(0.112, 0.006, 0.0015, 0.004, 0.003), {
    kind: 'cylinder',
    radius: 0.078,
    height: 0.085,
    border: 0.008,
    position: [0, 0.0455, 0],
  }]
  readonly title = 'Crème caramel'

  createModel(detail = 1) {
    return new PickupModel([{
      name: 'creme-caramel',
      geometry: caramelGeometry(mold, 60 * detail),
      material: custardMaterial(),
    }, {
      name: 'caramel-pool',
      geometry: caramelGeometry(spill, 30 * detail),
      material: glazedSurface(0.115, true),
    }])
  }
}
