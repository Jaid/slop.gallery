import type {LatticePoint} from '#src/lib/gallery/curios/lattice.ts'
import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'
import type {Vec3} from 'math'

import {lerp} from 'math'
import hsl from 'okhsl'
import {MeshStandardNodeMaterial, SphereGeometry} from 'three/webgpu'

import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'
import disc from '#src/lib/gallery/pickups/disc.ts'
import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import {mergeParts} from '#src/lib/geometry.ts'

import Dish from '../base/Dish.ts'
import ovenGlaze from '../lib/ovenGlaze.ts'
import {paint} from '../lib/pigment.ts'

/** Flesh around a backbone running toward +z: x and y describe a unit sphere’s cross section and t runs between its two tips. Its UVs let the plain bones share the shader of the gallery’s other plain materials, as three builds one for every set of attributes. */
function lobe(around: number, along: number, shape: (x: number, y: number, t: number) => Vec3) {
  return latticeGeometry(Array.from({length: along - 1}, (_, row) => {
    const v = (row + 1) * Math.PI / along
    const r = Math.sin(v)
    const t = (1 - Math.cos(v)) / 2
    return Array.from({length: around}, (_column, col) => {
      const a = 2 * Math.PI * col / around
      return {
        position: shape(r * Math.sin(a), r * Math.cos(a), t),
        values: [col / around, t],
      }
    })
  }), {
    extra: {
      name: 'uv',
      size: 2,
    },
    start: {
      position: shape(0, 0, 0),
      values: [0, 0],
    },
    end: {
      position: shape(0, 0, 1),
      values: [0, 1],
    },
  })
}
/** A saddle of breast meat narrowing at the neck and opening into the dark, rolled edge of the cavity at the other end. */
function breast(detail: number) {
  const around = 24 * detail
  const ring = (rx: number, up: number, down: number, y: number, z: number, cleft: number, rolled: number, tone: Vec3) => Array.from({length: around}, (_, col): LatticePoint => {
    const a = col * 2 * Math.PI / around
    const across = Math.sin(a)
    const vertical = Math.cos(a)
    const keel = vertical > 0 ? cleft * Math.exp(-((across / 0.19) ** 2)) : 0
    return {
      position: [rx * across, y + vertical * (vertical > 0 ? up : down) - keel, z + rolled * (0.6 * Math.cos(3 * a) - vertical)],
      values: tone,
    }
  })
  const white: Vec3 = [1, 1, 1]
  const rows = Array.from({length: 12 * detail}, (_, i) => {
    const v = (i + 1) * Math.PI / (16 * detail)
    const r = Math.sin(v)
    const t = (1 - Math.cos(v)) / 2
    return ring(r * (0.122 + 0.021 * t), r * (0.14 - 0.026 * t), r * 0.079, 0.079, -0.214 + 0.408 * t, 0.011 * r ** 2, 0, white)
  })
  rows.push(ring(0.063, 0.045, 0.044, 0.075, 0.158, 0.003, 0.006, [1, 0.9, 0.7]), ring(0.049, 0.033, 0.031, 0.075, 0.157, 0, 0.005, [0.62, 0.35, 0.23]), ring(0.032, 0.022, 0.018, 0.076, 0.133, 0, 0.002, [0.21, 0.1, 0.065]))
  return latticeGeometry(rows, {
    extra: {
      name: 'color',
      size: 3,
    },
    start: {
      position: [0, 0.079, -0.214],
      values: white,
    },
    end: {
      position: [0, 0.077, 0.129],
      values: [0.15, 0.08, 0.05],
    },
  })
}
/** Breast up with the wings folded back against its sides. The drumsticks narrow into the pair of exposed knuckles above the tail. */
export default class RoastTurkey extends Dish {
  readonly id = 'roast-turkey'
  readonly mass = 4.1
  readonly reach = 0.45
  readonly scales = [0.6, 0.8, 1] as const
  readonly shapes: ReadonlyArray<PickupShape> = [...disc(0.057, 0.036, 0.0015, 0, -0.01), {
    kind: 'box',
    size: [0.256, 0.186, 0.365],
    border: 0.09,
    position: [0, 0.111, -0.031],
  }, ...[-1, 1].map((side): PickupShape => ({
    kind: 'box',
    size: [0.098, 0.096, 0.222],
    border: 0.04,
    position: [side * 0.123, 0.115, 0.113],
    rotation: [-0.4, 0, 0],
  }))]
  readonly title = 'Golden roast turkey'

  createModel(detail = 1) {
    const skin = [breast(detail)]
    const bones = []
    for (const side of [-1, 1]) {
      const hip = (t: number) => side * (0.105 + 0.046 * Math.sin(Math.PI * t) - 0.048 * t ** 2)
      const knee = 0.147 + side * 0.008
      const length = 0.199 + side * 0.009
      skin.push(paint(lobe(12 * detail, 9 * detail, (x, y, t) => [hip(t) + x * (0.087 - 0.063 * t), lerp(0.067, knee, t ** 1.3) + y * (0.082 - 0.057 * t), -0.009 + length * t]), hsl.integer(72, 22, 94)))
      // A fat elbow and a much slimmer pointed flight tucked under it in the opposite direction.
      skin.push(paint(lobe(10 * detail, 8 * detail, (x, y, t) => [side * (0.082 + 0.055 * t) + x * (0.052 - 0.021 * t), 0.097 - 0.043 * t + y * 0.037, -0.166 + 0.13 * t]), hsl.integer(59, 34, 86)))
      skin.push(paint(lobe(8 * detail, 6 * detail, (x, y, t) => [side * (0.098 + 0.051 * t) + x * 0.016 * t, 0.045 + 0.003 * t + y * 0.019 * t, -0.173 + 0.127 * t]), hsl.integer(54, 46, 79)))
      const end = length - 0.009
      bones.push(lobe(8 * detail, 5 * detail, (x, y, t) => [hip(1) - side * 0.012 * t + x * 0.01, knee - 0.003 + 0.029 * t + y * 0.009, end - 0.009 + 0.039 * t]))
      for (const knob of [-1, 1]) {
        const joint = new SphereGeometry(1, 7 * detail, 3 * detail)
        bones.push(joint.scale(0.008, 0.01, 0.011).translate(hip(1) - side * 0.012 + knob * 0.0055, knee + 0.025 + knob * 0.0015, end + 0.026))
      }
    }
    return new PickupModel([
      {
        name: 'basted-skin',
        geometry: mergeParts(skin),
        material: ovenGlaze(hsl.integer(65, 87, 67), hsl.integer(44, 80, 38), 0.31),
      },
      {
        name: 'drumstick-bones',
        geometry: mergeParts(bones),
        material: new MeshStandardNodeMaterial({
          color: hsl.integer(85, 40, 86),
          roughness: 0.57,
        }),
      },
    ])
  }
}
