import type {CurioShape} from '#src/lib/gallery/curios/base/Curio.ts'

import hsl from 'okhsl'
import {atan, color, float, mix, mx_noise_float, positionLocal, vec2, vec3} from 'three/tsl'
import {Color, ExtrudeGeometry, MeshStandardNodeMaterial, Shape} from 'three/webgpu'

import {CurioModel} from '#src/lib/gallery/curios/base/Curio.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import PlatedFood from './PlatedFood.ts'
import {turned} from './surfaces.ts'

const radius = 0.147
const angle = 1.28
const half = 0.017
function melonMaterial() {
  const material = new MeshStandardNodeMaterial({roughness: 0.37})
  const p = positionLocal
  const fromTip = p.xy.sub(vec2(0, radius))
  const r = vec3(fromTip, p.z).length()
  const grain = mx_noise_float(p.mul(vec3(160, 160, 260)))
  const pulp = mx_noise_float(p.mul(810))
  const cells = visibleDetail(p.fwidth().length(), 0.0028)
  const flesh = mix(color(hsl.integer(19, 97, 44)), color(hsl.integer(24, 97, 58)), grain.mul(0.7).add(0.5)).mul(pulp.mul(cells).mul(0.27).add(1))
  const depth = float(radius).sub(r).add(grain.mul(0.0013))
  const pale = mix(color(hsl.integer(127, 61, 84)), color(hsl.integer(82, 53, 93)), depth.smoothstep(0.002, 0.012))
  // Longitudinal green stripes continue across the peel and through its thin cut edge.
  const stripe = atan(fromTip.y, fromTip.x).mul(35).add(p.z.mul(13)).add(grain.mul(0.8)).sin().smoothstep(-0.15, 0.58)
  const peel = mix(color(hsl.integer(148, 77, 29)), color(hsl.integer(132, 70, 50)), stripe)
  material.colorNode = mix(mix(peel, pale, depth.smoothstep(0.002, 0.005)), flesh, depth.smoothstep(0.011, 0.017))
  material.normalNode = heightNormal(pulp.mul(cells).mul(0.00016))
  return material
}

/** A sharp radial cut through the melon. One slice stands on its rind, the other rests on a cut face with its seeds looking up. */
export default class Watermelon extends PlatedFood {
  readonly id: string
  readonly mass = 0.27
  readonly reach = 0.17
  // A rounded foot supporting the curved rind and three narrowing bands up to the point.
  readonly shapes: ReadonlyArray<CurioShape> = [
    {
      kind: 'box',
      size: [0.081, 0.026, 2 * half],
      border: 0.012,
      position: [0, 0.013, 0],
    },
    {
      kind: 'box',
      size: [0.163, 0.031, 2 * half],
      border: 0.014,
      position: [0, 0.034, 0],
    },
    {
      kind: 'box',
      size: [0.102, 0.052, 2 * half],
      border: 0.012,
      position: [0, 0.073, 0],
    },
    {
      kind: 'box',
      size: [0.045, 0.046, 2 * half],
      border: 0.012,
      position: [0, 0.116, 0],
    },
  ]
  readonly title = 'Watermelon wedge'

  constructor(private readonly pose: 'flat' | 'upright') {
    const flat = pose === 'flat'
    // The flat slice’s +z face looks up; its center stands half its thickness above the well.
    super('watermelon', flat ? -0.012 : 0.023, flat ? 0.087 : -0.076, flat ? [-Math.PI / 2, 0, 0.62] : [0, -0.24, 0], flat ? half : 0)
    this.id = flat ? 'watermelon-wedge-2' : 'watermelon-wedge-1'
  }

  createModel(detail = 1) {
    const cut = new Shape
    const start = -(Math.PI + angle) / 2
    cut.moveTo(0, radius)
    cut.lineTo(radius * Math.cos(start), radius * (1 + Math.sin(start)))
    cut.absarc(0, radius, radius, start, start + angle, false)
    cut.closePath()
    const bevel = 0.0008
    const wedge = new ExtrudeGeometry(cut, {
      depth: 2 * (half - bevel),
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: detail,
      curveSegments: 12 * detail,
      steps: 2 * detail,
    })
    wedge.translate(0, 0, bevel - half)
    // Two parallel knife cuts through a sphere, not an extrusion of a circular sector: the peel bulges between the cuts. Give the round skin its radial normal, keeping the knife planes crisp.
    const pos = wedge.getAttribute('position')
    const normal = wedge.getAttribute('normal')
    for (let i = 0; i < pos.count; i++) {
      const [x, y, z] = [pos.getX(i), pos.getY(i) - radius, pos.getZ(i)]
      const scale = Math.sqrt(1 - (z / radius) ** 2)
      pos.setXYZ(i, x * scale, radius + y * scale, z)
      if (x * normal.getX(i) + y * normal.getY(i) > radius * 0.97) {
        normal.setXYZ(i, x * scale / radius, y * scale / radius, z / radius)
      }
    }
    const seeds = []
    const pip = new Color(hsl.integer(22, 38, 17))
    // Each pip has a mahogany hull, a raised chine and a pointed buff hilum. They sit just under the knife plane, not floating over it.
    const hilum = new Color(hsl.integer(61, 56, 49))
    for (const face of [-1, 1]) {
      for (const [i, [distance, theta]] of [[0.065, 0.25], [0.068, 0.7], [0.075, 1.01], [0.091, 0.45], [0.097, 0.88], [0.116, 0.15], [0.11, 0.55], [0.119, 1.08], [0.104, 0.24], [0.082, 1.16]].entries()) {
        const a = theta + start + 0.045 * Math.sin(i * 3 + face + Number(this.pose === 'flat'))
        const shell = i < 8 ? pip : hilum
        const seed = turned(8 * detail, [[0.0005, 0.0042, hilum], [0.0022, 0.0015, shell], [0.0026, -0.0017, shell], [0.0016, -0.0038, shell]])
        seed.scale(i < 8 ? 1.08 : 0.76, 1, 0.43).rotateZ(a + Math.PI / 2 + i % 3 * 0.17).translate(distance * Math.cos(a), radius + distance * Math.sin(a), face * (half - 0.00017))
        seeds.push(seed)
      }
    }
    return new CurioModel([
      {
        name: 'flesh-pith-peel',
        geometry: mergeParts([wedge.deleteAttribute('uv')]),
        material: melonMaterial(),
      },
      {
        name: 'melon-pips',
        geometry: mergeParts(seeds),
        material: new MeshStandardNodeMaterial({
          vertexColors: true,
          roughness: 0.33,
        }),
      },
    ])
  }
}
