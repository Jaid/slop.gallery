import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'
import type {Vec3} from 'math'

import hsl from 'okhsl'
import {color, mix, mx_noise_float, mx_worley_noise_float, positionGeometry} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'
import disc from '#src/lib/gallery/pickups/disc.ts'
import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {heightNormal} from '#src/lib/materials/filters.ts'
import {studioEnvironment} from '#src/lib/materials/studio.ts'

import Dish from '../base/Dish.ts'
import ovenGlaze from '../lib/ovenGlaze.ts'
import {paint} from '../lib/pigment.ts'

/** Where the glazed fruit domes up through the windows in the pastry. */
const fillingHeight = (r: number) => 0.047 + 0.01 * Math.max(0, 1 - (r / 0.134) ** 2)
const pitch = 0.047
const tuckRadius = 0.144
/** A ribbon with a flat underside and a slightly puffed crown. At each crossing one ribbon rises as the other dips. Its ends are cut to the circle and tucked under the crimp. */
function ribbon(k: number, crosswise: boolean, detail: number) {
  const across = k * pitch
  const over = (k % 2 ? -1 : 1) * (crosswise ? -1 : 1)
  const at = (u: number, v: number, thickness: number): Vec3 => {
    const x = across + v * 0.009
    const z = u * Math.sqrt(tuckRadius ** 2 - x ** 2)
    const r = Math.hypot(x, z)
    const wave = over * 0.005 * Math.cos(Math.PI * z / pitch)
    const tucked = Math.max(0, (r - 0.131) / (tuckRadius - 0.131))
    return [x, fillingHeight(r) + 0.005 + wave + thickness - 0.005 * tucked, z]
  }
  const along = detail * Math.ceil(2 * Math.sqrt(tuckRadius ** 2 - across ** 2) / (pitch * 0.56))
  const sides = 4 * detail
  const geometry = latticeGeometry(Array.from({length: along + 1}, (_, i) => Array.from({length: sides + 1}, (_column, j) => {
    const a = j * Math.PI / sides
    return {position: at(2 * i / along - 1, -Math.cos(a), 0.0045 * Math.sin(a))}
  }))) // Both open ends are buried in the rim.
  return crosswise ? geometry.rotateY(Math.PI / 2) : geometry
}
/** The baked shell flares from a flat base to a pinched lip. The inside and outside of each pinch are staggered as if pressed between a finger and thumb. */
function shell(detail: number) {
  const crimps = 12
  const around = 6 * crimps * detail
  const profile = [[0.13, 0.045, 0.15, 0.8], [0.136, 0.059, 0.72, 0.7], [0.145, 0.063, 1, 0], [0.152, 0.056, 0.96, -0.65], [0.148, 0.044, 0.43, -1.05], [0.13, 0.005, 0.06, -1.4], [0.127, 0, 0, 0]]
  return latticeGeometry(profile.map(([r, y, depth, phase]) => Array.from({length: around}, (_, i) => {
    const a = i * 2 * Math.PI / around
    const pinch = depth * Math.cos(crimps * a + phase + 0.23 * Math.sin(3 * a))
    const radius = r + pinch * 0.005
    return {position: [radius * Math.sin(a), y + pinch * 0.0038, radius * Math.cos(a)]}
  })), {end: {position: [0, 0, 0]}})
}

export default class LatticePie extends Dish {
  readonly id = 'lattice-pie'
  readonly mass = 1.15
  readonly reach = 0.29
  readonly scales = [0.8, 1, 1.5] as const
  readonly shapes: ReadonlyArray<PickupShape> = [...disc(0.135, 0.054, 0.008), {
    kind: 'cylinder',
    radius: 0.152,
    height: 0.023,
    position: [0, 0.052, 0],
    border: 0.009,
  }]
  readonly title = 'Lattice cherry pie'

  createModel(detail = 1) {
    const pastry = [paint(shell(detail), hsl.integer(73, 33, 91))]
    for (let k = -2; k <= 2; k++) {
      for (const crosswise of [false, true]) {
        pastry.push(paint(ribbon(k, crosswise, detail), 0xFF_FF_FF))
      }
    }
    const fruit = latticeGeometry([0.081, 0.135].map(r => Array.from({length: 30 * detail}, (_, i) => {
      const a = i * 2 * Math.PI / (30 * detail)
      return {position: [r * Math.sin(a), fillingHeight(r), r * Math.cos(a)]}
    })), {start: {position: [0, fillingHeight(0), 0]}})
    const jam = new MeshPhysicalNodeMaterial({
      roughness: 0.16,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      envMap: studioEnvironment,
      envMapIntensity: 0.92,
    })
    const cherries = mx_worley_noise_float(positionGeometry.xz.mul(54)).smoothstep(0.13, 0.84).oneMinus()
    const syrup = mx_noise_float(positionGeometry.mul(91))
    jam.colorNode = mix(color(hsl.integer(351, 84, 25)), color(hsl.integer(18, 83, 49)), cherries.mul(0.83).add(syrup.mul(0.14)))
    jam.normalNode = heightNormal(cherries.mul(0.0035).add(syrup.mul(0.0007)))
    jam.clearcoatNormalNode = jam.normalNode
    return new PickupModel([
      {
        name: 'pinched-crust-and-lattice',
        geometry: mergeParts(pastry),
        material: ovenGlaze(hsl.integer(79, 80, 77), hsl.integer(57, 78, 51), 0.37),
      },
      {
        name: 'cherry-filling',
        geometry: fruit,
        material: jam,
      },
    ])
  }
}
