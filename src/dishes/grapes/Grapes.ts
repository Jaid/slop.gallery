import type {LatticePoint} from '#src/lib/gallery/curios/lattice.ts'
import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'
import type {Vec3} from 'math'

import {lerp} from 'math'
import hsl from 'okhsl'
import {attribute, color, float, mix, mx_noise_float, positionGeometry, uv} from 'three/tsl'
import {CatmullRomCurve3, IcosahedronGeometry, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, Vector3} from 'three/webgpu'

import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'
import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {line} from '#src/lib/materials/filters.ts'
import {studioEnvironment} from '#src/lib/materials/studio.ts'

import Dish from '../base/Dish.ts'
import {paint} from '../lib/pigment.ts'

/** Broad shoulders at the cut stem, dwindling to one berry at the toe. Each higher tier nests in the hollows below it. */
function fruit(detail: number) {
  const colors = [hsl.integer(319, 62, 35), hsl.integer(305, 58, 41), hsl.integer(330, 64, 36), hsl.integer(299, 54, 38), hsl.integer(324, 58, 43)]
  const berry = new IcosahedronGeometry(1, 2 * detail - 1)
  const rows = [
    // z, berries across, center x, rise off the plate
    [-0.059, 3, -0.003, 0],
    [-0.016, 3, 0.008, 0],
    [0.026, 2, -0.006, 0],
    [0.066, 2, 0.009, 0],
    [0.105, 1, 0.011, 0],
    [-0.062, 2, 0.015, 0.036],
    [-0.023, 2, -0.015, 0.036],
    [0.018, 2, 0.01, 0.034],
    [0.063, 1, 0.002, 0.032],
    [-0.047, 1, -0.01, 0.071],
    [-0.005, 1, 0.006, 0.068],
  ]
  let i = 0
  const parts = rows.flatMap(([z, count, center, rise]) => Array.from({length: count}, (_, col) => {
    const r = 0.0237 - 0.014 * z + 0.0026 * Math.sin(i * 5.3)
    const x = center + (col - (count - 1) / 2) * 0.046
    const grape = berry.clone().rotateY(i * 2.4).rotateX(i * 1.3).scale(r, r * 1.06, r * (1.14 + 0.06 * Math.sin(i)))
    grape.computeBoundingBox()
    grape.translate(x + 0.007 * Math.sin(25 * z), rise * 0.95 - grape.boundingBox!.min.y, z + 0.004 * Math.sin(i * 2.3))
    return paint(grape, colors[i++ % colors.length])
  }))
  berry.dispose()
  return mergeParts(parts)
}
/** A tapered shoot with a cut end, swept in the curve’s normal planes so its curl has no pinched bends. Nothing reads its UVs, but with them, its plain brown shares the shader of the gallery’s other plain materials, as three builds one for every set of attributes. */
function shoot(points: Array<Vec3>, steps: number, sides: number, base: number, cut: number) {
  const curve = new CatmullRomCurve3(points.map(point => new Vector3(...point)))
  const {normals, binormals} = curve.computeFrenetFrames(steps, false)
  return latticeGeometry(Array.from({length: steps + 1}, (_, i) => {
    const t = i / steps
    const center = curve.getPointAt(t)
    const radius = lerp(base, cut, t)
    return Array.from({length: sides}, (_column, j) => {
      const a = j * 2 * Math.PI / sides
      return {
        position: center.clone().addScaledVector(normals[i], radius * Math.cos(a)).addScaledVector(binormals[i], -radius * Math.sin(a)).toArray(),
        values: [j / sides, t],
      }
    })
  }), {
    extra: {
      name: 'uv',
      size: 2,
    },
    start: {
      position: points[0],
      values: [0, 0],
    },
    end: {
      position: points.at(-1)!,
      values: [0, 1],
    },
  })
}
const leafPoint = (u: number, v: number, back = 0): LatticePoint => ({
  position: [-0.034 - 0.098 * u, 0.124 - 0.062 * u ** 2 + 0.01 * Math.sin(3 * u) - 0.022 * Math.abs(v) + 0.018 * v - back, -0.099 + 0.102 * v + 0.034 * u],
  values: [u, v],
})
/** Five pointed lobes, folded up along the midrib and drooping over one shoulder of the bunch. UVs follow the leaf, not the table. */
function vineLeaf() {
  const half = [[0.08, 0], [-0.08, 0.22], [-0.084, 0.33], [0.01, 0.325], [0.12, 0.49], [0.24, 0.33], [0.31, 0.4], [0.53, 0.51], [0.53, 0.39], [0.64, 0.4], [0.58, 0.23], [0.72, 0.23], [0.71, 0.17], [0.85, 0.14], [1, 0]]
  const edge = [...half.map(([u, v]) => [u, -v]), ...half.slice(1, -1).toReversed()]
  const midrib = 0.135
  return latticeGeometry([
    edge.map(([u, v]) => leafPoint(lerp(midrib, u, 0.5), v * 0.5)),
    edge.map(([u, v]) => leafPoint(u, v)),
    edge.map(([u, v]) => leafPoint(u, v, 0.0007)),
  ], {
    extra: {
      name: 'uv',
      size: 2,
    },
    start: leafPoint(midrib, 0),
    end: leafPoint(midrib, 0, 0.001),
  })
}

export default class Grapes extends Dish {
  readonly id = 'grapes'
  readonly mass = 0.41
  readonly reach = 0.29
  readonly scales = [0.7, 0.8, 1.2] as const
  readonly shapes: ReadonlyArray<PickupShape> = [
    {
      kind: 'box',
      size: [0.15, 0.119, 0.18],
      border: 0.052,
      position: [0, 0.0595, -0.018],
    },
    {
      kind: 'box',
      size: [0.079, 0.064, 0.119],
      border: 0.029,
      position: [0.009, 0.032, 0.074],
    },
    {
      kind: 'box',
      size: [0.172, 0.032, 0.068],
      border: 0.014,
      position: [-0.026, 0.11, -0.105],
    },
  ]
  readonly title = 'A bunch of muscat grapes'

  createModel(detail = 1) {
    const pulp = new MeshPhysicalNodeMaterial({
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      envMap: studioEnvironment,
      envMapIntensity: 1.15,
    })
    const bloom = mx_noise_float(positionGeometry.mul(99)).smoothstep(-0.4, 0.5)
    pulp.colorNode = mix(attribute<'vec3'>('color', 'vec3'), color(hsl.integer(302, 34, 62)), bloom.mul(0.13))
    pulp.roughnessNode = float(0.14).add(bloom.mul(0.18))
    const fork: Vec3 = [-0.018, 0.113, -0.085]
    const stem = mergeParts([
      shoot([fork, [-0.027, 0.124, -0.093], leafPoint(0.13, 0).position], 3 * detail, 4 * detail, 0.0021, 0.0016),
      shoot([[0.016, 0.07, 0.018], [-0.008, 0.097, -0.037], fork, [0.001, 0.142, -0.122], [0.042, 0.137, -0.138], [0.057, 0.119, -0.12], [0.042, 0.12, -0.108]], 15 * detail, 5 * detail, 0.0026, 0.0046),
      shoot([[-0.049, 0.056, -0.055], [-0.035, 0.085, -0.072], fork], 4 * detail, 4 * detail, 0.0016, 0.003),
      shoot([[0.048, 0.059, -0.049], [0.027, 0.092, -0.074], fork], 4 * detail, 4 * detail, 0.0018, 0.003),
    ])
    const leaf = new MeshStandardNodeMaterial({roughness: 0.66})
    const [u, v] = [uv().x.sub(0.12), uv().y.abs()]
    const veins = line(v, 0.009).max(line(v.sub(u.mul(0.83)), 0.008)).max(line(v.sub(u.mul(3.1)), 0.018))
    const green = mix(color(hsl.integer(137, 62, 31)), color(hsl.integer(124, 58, 50)), mx_noise_float(positionGeometry.mul(110)).mul(0.5).add(0.5))
    leaf.colorNode = mix(green, color(hsl.integer(109, 57, 65)), veins.mul(0.82))
    return new PickupModel([
      {
        name: 'muscat-grapes',
        geometry: fruit(detail),
        material: pulp,
      },
      {
        name: 'curled-stem',
        geometry: stem,
        material: new MeshStandardNodeMaterial({
          color: hsl.integer(78, 47, 43),
          roughness: 0.79,
        }),
      },
      {
        name: 'vine-leaf',
        geometry: vineLeaf(),
        material: leaf,
      },
    ])
  }
}
