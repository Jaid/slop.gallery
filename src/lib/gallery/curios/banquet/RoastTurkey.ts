import type {Vec3} from '../../types.ts'
import type {CurioShape} from '../base/Curio.ts'
import type {LatticePoint} from '../lattice.ts'

import hsl from 'okhsl'
import {MeshStandardNodeMaterial, SphereGeometry} from 'three/webgpu'

import {mergeParts} from '../../../geometry.ts'
import {CurioModel} from '../base/Curio.ts'
import latticeGeometry from '../lattice.ts'
import BanquetFood from './BanquetFood.ts'
import {ovenGlaze, tint} from './surfaces.ts'

/** Flesh around a backbone running toward +z: x and y describe a unit sphere’s cross section and t runs between its two tips. */
function lobe(around: number, along: number, shape: (x: number, y: number, t: number) => Vec3) {
  return latticeGeometry(Array.from({length: along - 1}, (_, row) => {
    const v = (row + 1) * Math.PI / along
    const r = Math.sin(v)
    const t = (1 - Math.cos(v)) / 2
    return Array.from({length: around}, (_column, col) => {
      const a = 2 * Math.PI * col / around
      return {position: shape(r * Math.sin(a), r * Math.cos(a), t)}
    })
  }), {
    start: {position: shape(0, 0, 0)},
    end: {position: shape(0, 0, 1)},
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
const stalk = (t: number): Vec3 => [-0.008 + t * 0.059, 0.07 - t * 0.032, 0.137 + t * 0.069]
/** A sprig of sage tucked into the cavity. Each leaf folds along a thick midrib and curls down again at the point. */
function sage() {
  const pieces = [tint(lobe(5, 5, (x, y, t) => {
    const [sx, sy, sz] = stalk(t)
    return [sx + x * 0.002, sy + y * 0.002, sz]
  }), hsl.integer(97, 39, 43))]
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? -1 : 1
    const [sx, sy, sz] = stalk(0.19 + i * 0.144)
    const size = 1 - i * 0.055
    pieces.push(tint(lobe(4, 4, (x, y, t) => [sx + size * (side * 0.027 * t + x * 0.0075), sy + size * (0.008 * Math.sin(Math.PI * t) + 0.0027 * y - 0.006 * t), sz + size * (0.022 * t - side * 0.008 * x)]), i % 2 ? hsl.integer(138, 35, 47) : hsl.integer(127, 43, 53)))
  }
  return mergeParts(pieces)
}

/** Breast up with the wings folded back against its sides. The drumsticks narrow into the pair of exposed knuckles above the tail. */
export default class RoastTurkey extends BanquetFood {
  readonly id = 'roast-turkey'
  readonly mass = 4.1
  readonly reach = 0.45
  readonly shapes: ReadonlyArray<CurioShape> = [{
    kind: 'box',
    size: [0.256, 0.204, 0.365],
    border: 0.09,
    position: [0, 0.102, -0.031],
  }, ...[-1, 1].map((side): CurioShape => ({
    kind: 'box',
    size: [0.098, 0.096, 0.222],
    border: 0.04,
    position: [side * 0.123, 0.115, 0.113],
    rotation: [-0.4, 0, 0],
  }))]
  readonly title = 'Golden roast turkey'

  constructor() {
    super('turkey', -0.44)
  }

  createModel(detail = 1) {
    const skin = [breast(detail)]
    const bones = []
    for (const side of [-1, 1]) {
      const hip = (t: number) => side * (0.105 + 0.046 * Math.sin(Math.PI * t) - 0.048 * t ** 2)
      const knee = 0.147 + side * 0.008
      const length = 0.199 + side * 0.009
      skin.push(tint(lobe(12 * detail, 9 * detail, (x, y, t) => [hip(t) + x * (0.087 - 0.063 * t), 0.067 + (knee - 0.067) * t ** 1.3 + y * (0.082 - 0.057 * t), -0.009 + length * t]), hsl.integer(72, 22, 94)))
      // A fat elbow and a much slimmer pointed flight tucked under it in the opposite direction.
      skin.push(tint(lobe(10 * detail, 8 * detail, (x, y, t) => [side * (0.082 + 0.055 * t) + x * (0.052 - 0.021 * t), 0.097 - 0.043 * t + y * 0.037, -0.166 + 0.13 * t]), hsl.integer(59, 34, 86)))
      skin.push(tint(lobe(8 * detail, 6 * detail, (x, y, t) => [side * (0.098 + 0.051 * t) + x * 0.016 * t, 0.045 + 0.003 * t + y * 0.019 * t, -0.173 + 0.127 * t]), hsl.integer(54, 46, 79)))
      const end = length - 0.009
      bones.push(lobe(8 * detail, 5 * detail, (x, y, t) => [hip(1) - side * 0.012 * t + x * 0.01, knee - 0.003 + 0.029 * t + y * 0.009, end - 0.009 + 0.039 * t]))
      for (const knob of [-1, 1]) {
        const joint = new SphereGeometry(1, 7 * detail, 3 * detail)
        bones.push(joint.scale(0.008, 0.01, 0.011).translate(hip(1) - side * 0.012 + knob * 0.0055, knee + 0.025 + knob * 0.0015, end + 0.026).deleteAttribute('uv'))
      }
    }
    return new CurioModel([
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
      {
        name: 'sage-sprig',
        geometry: sage(),
        material: new MeshStandardNodeMaterial({
          vertexColors: true,
          roughness: 0.8,
        }),
      },
    ])
  }
}
