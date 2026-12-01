import type {Vec3} from '#src/lib/gallery/types.ts'

import hsl from 'okhsl'
import {atan, color, float, mix, mx_noise_float, positionGeometry, uv, vec2} from 'three/tsl'
import {Color, MathUtils} from 'three/webgpu'

import {CurioModel} from '#src/lib/gallery/curios/base/Curio.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {heightNormal, inside, visibleDetail} from '#src/lib/materials/filters.ts'

import {finish, interval, loft, planarUV, tinted} from './model.ts'

/** Cross sections from lip to tail wrist: x, height of the spine, half thickness, half breadth and bend along z. The upper flank faces the diner. */
const bream = [
  [-0.173, 0.018, 0.003, 0.005, 0.006],
  [-0.167, 0.019, 0.009, 0.018, 0.007],
  [-0.149, 0.023, 0.018, 0.031, 0.004],
  [-0.128, 0.027, 0.024, 0.044, 0.002],
  [-0.098, 0.029, 0.028, 0.055, 0],
  [-0.066, 0.031, 0.031, 0.059, -0.002],
  [-0.035, 0.031, 0.031, 0.06, -0.003],
  [0.002, 0.029, 0.029, 0.055, -0.003],
  [0.037, 0.025, 0.025, 0.045, -0.003],
  [0.073, 0.019, 0.019, 0.031, -0.005],
  [0.098, 0.015, 0.014, 0.019, -0.008],
  [0.119, 0.012, 0.01, 0.012, -0.011],
  [0.136, 0.011, 0.007, 0.009, -0.013],
  [0.144, 0.011, 0.002, 0.007, -0.013],
] as const
export default function roastedFish(detail: number) {
  const body = loft(bream, 20 * detail, ([x, y, thickness, breadth, bend], u) => [x, y + thickness * Math.cos(u), bend - breadth * Math.sin(u)])
  const fins = [
    // The forked caudal fan. Its center rays are much shorter than the swept lobes.
    fin(9, detail, t => {
      const a = t * 2 - 1
      return [[0.127, 0.012, -0.013 + a * 0.007], [0.151 + Math.abs(a) ** 1.45 * 0.034, 0.005 + a ** 2 * 0.008, -0.012 + a * 0.043]]
    }),
    fin(11, detail, t => {
      const x = -0.092 + 0.187 * t
      const [y, thick, breadth, bend] = sectionAt(x)
      const rootZ = bend - breadth * 0.92
      const sail = Math.sin(t ** 0.78 * Math.PI) ** 0.68
      return [[x, y + thick * 0.32, rootZ], [x + 0.01 + sail * 0.014, y + 0.004 + sail * 0.019, rootZ - 0.007 - sail * 0.032]]
    }),
    fin(5, detail, t => [[0.103 - t * 0.055, 0.012 + t * 0.006, 0.003 + t * 0.029], [0.113 - t * 0.043, 0.007, 0.01 + t * 0.042]]),
    // The pectoral drapes over the cheek. Sample the flank under the whole web, not just at its ends.
    fin(6, detail, t => [[-0.097 + t * 0.002, -0.0004, 0.006 + t * 0.018], [-0.049 - t * 0.022, 0.0015, 0.032 + Math.sin(t * Math.PI * 0.64) * 0.011]], (x, z) => {
      const [y, thick, breadth, bend] = sectionAt(x)
      return y + thick * Math.sqrt(Math.max(0, 1 - ((z - bend) / breadth) ** 2))
    }),
  ]
  const finMaterial = finish(0.35, true)
  // One cut face flat on the well, the other propped against the belly on its rind.
  const leaning = lemon(detail).rotateY(0.38).rotateX(0.4)
  leaning.computeBoundingBox()
  const rounds = mergeParts([lemon(detail).translate(-0.054, 0, 0.091), leaning.translate(0.022, -leaning.boundingBox!.min.y, 0.0785)])
  return new CurioModel([
    {
      name: 'roast-bream',
      geometry: body,
      material: roastedSkin(),
    },
    {
      name: 'bream-fins-and-eye',
      geometry: mergeParts([...fins, eye(detail)]),
      material: finMaterial,
    },
    {
      name: 'lemon-rounds',
      geometry: rounds,
      material: lemonMaterial(),
    },
  ])
}
/** Interpolate the same stations as the skin to seat the fin roots against it. */
function sectionAt(x: number) {
  const i = bream.findIndex(([end]) => end >= x)
  const a = bream[i - 1]
  const b = bream[i]
  const t = (x - a[0]) / (b[0] - a[0])
  return [1, 2, 3, 4].map(k => MathUtils.lerp(a[k], b[k], t))
}
function roastedSkin() {
  const skin = finish(0.35)
  const p = positionGeometry
  const mottle = mx_noise_float(p.mul(64)).mul(0.5).add(0.5)
  const blister = mx_noise_float(p.mul(377)).mul(visibleDetail(p.fwidth().length(), 0.004))
  const char = mottle.add(blister.mul(0.14)).smoothstep(0.51, 0.79)
  const belly = p.z.add(mottle.mul(0.015)).smoothstep(-0.04, 0.048)
  const silver = mix(color(hsl.integer(92, 26, 42)), color(hsl.integer(85, 39, 84)), belly)
  const gilded = mix(silver, color(hsl.integer(66, 82, 61)), mottle.mul(0.7))
  const roasted = mix(gilded, color(hsl.integer(46, 74, 30)), char.mul(0.8).max(p.x.smoothstep(0.116, 0.143)))
  // Stagger the scallops row by row. The operculum is smooth and bordered by a crescent.
  const gill = p.x.add(0.091).add(p.z.mul(p.z).mul(8)).sub(p.z.mul(0.1))
  const row = p.z.add(p.y.mul(0.3)).mul(164)
  const tile = p.x.mul(138).add(row.floor().mod(2).mul(0.5)).add(row.fract().sub(0.5).pow2().mul(2.1))
  const detail = visibleDetail(p.fwidth().length(), 0.008)
  const scale = tile.fract().sub(0.5).abs().smoothstep(0.02, 0.19).oneMinus().mul(detail).mul(gill.smoothstep(0, 0.008))
  const edged = roasted.mul(float(1).sub(scale.mul(0.26)).sub(gill.abs().smoothstep(0.0008, 0.0028).oneMinus().mul(0.66)))
  // The knife opens three tapered slits, toasted at the lips with lighter flesh inside.
  const score = (x: number, length: number) => vec2(p.x.sub(x).add(p.z.mul(0.5)).add(p.z.pow2().mul(3)).div(0.0048), p.z.div(length)).length()
  const cut = score(-0.047, 0.04).min(score(-0.005, 0.038)).min(score(0.035, 0.029)).add(mottle.mul(0.32))
  const mouth = p.x.add(0.16).mul(0.38).add(p.z).sub(0.007).abs().smoothstep(0.0006, 0.0019).oneMinus().mul(p.x.smoothstep(-0.149, -0.14).oneMinus())
  const crisp = mix(edged, color(hsl.integer(46, 64, 21)), inside(cut.sub(1.3)).max(mouth))
  skin.colorNode = mix(crisp, color(hsl.integer(73, 50, 80)), inside(cut.sub(0.73)).mul(0.85))
  skin.roughnessNode = float(0.21).add(char.mul(0.17)).add(inside(cut.sub(1.3)).mul(0.15))
  skin.normalNode = heightNormal(blister.mul(0.00013).add(scale.mul(-0.00032)).add(mottle.mul(0.0007)).sub(cut.smoothstep(0.2, 1.4).oneMinus().mul(0.0018)))
  return skin
}
/** A web stretched between the roots and ends of a fan of bony rays. Light catches the raised rays rather than just painted stripes. */
function fin(rays: number, detail: number, span: (t: number) => readonly [Vec3, Vec3], seat?: (x: number, z: number) => number) {
  const raysAcross = interval(rays * 2 * detail).map(t => {
    const [root, tip] = span(t)
    return {
      root,
      tip,
      ridge: 0.5 + 0.5 * Math.cos(2 * Math.PI * rays * t),
    }
  })
  // Each ray is a lenticular section with meat at the root and a crisp thin edge at the fringe.
  const sides = 6
  const web = loft(raysAcross, sides, ({root, tip, ridge}, u) => {
    const along = (1 - Math.cos(u)) / 2
    const reach = along * (0.91 + ridge * 0.09)
    const x = MathUtils.lerp(root[0], tip[0], reach)
    const z = MathUtils.lerp(root[2], tip[2], reach)
    const y = MathUtils.lerp(root[1], tip[1], reach) + along * ridge * 0.0018 + Math.sin(u) * (0.001 + 0.0012 * ridge)
    return [x, y + (seat?.(x, z) ?? 0), z]
  })
  const ochre = new Color(hsl.integer(65, 69, 58))
  const toast = new Color(hsl.integer(44, 66, 32))
  return tinted(web, (_x, _y, _z, i) => {
    const ray = raysAcross[Math.min(raysAcross.length - 1, Math.floor(i / sides))]
    return toast.clone().lerp(ochre, (0.15 + 0.65 * ray.ridge) * (0.75 - 0.25 * Math.cos(i * 2 * Math.PI / sides)))
  })
}
function eye(detail: number) {
  const socket = new Color(hsl.integer(48, 36, 22))
  const iris = new Color(hsl.integer(76, 62, 70))
  const pupil = new Color(hsl.integer(48, 20, 12))
  const rings = [[0.0039, 0.0048], [0.0046, 0.0041], [0.0049, 0.0038], [0.007, 0.0031], [0.0076, 0.0026], [0.009, 0.002], [0.0095, -0.0015]] as const
  const g = loft(rings, 16 * detail, ([r, y], u) => [r * Math.sin(u), y, r * Math.cos(u)])
  return tinted(g, (x, y, z) => (Math.hypot(x, z) < 0.0048 ? pupil : (y > 0.0025 ? iris : socket))).rotateX(-0.21).rotateZ(0.27).translate(-0.132, 0.0468, -0.014)
}
function lemonMaterial() {
  const material = finish(0.22)
  const p = uv()
  const r = p.length()
  const noise = mx_noise_float(p.mul(37))
  const angle = atan(p.y, p.x).add(r.mul(0.055)).add(noise.mul(0.005))
  const ray = angle.mul(4.5).sin().abs().mul(r)
  const membrane = ray.smoothstep(0.008, 0.055).oneMinus().max(r.smoothstep(0.82, 0.87)).max(r.smoothstep(0.07, 0.13).oneMinus())
  const pulp = mix(color(hsl.integer(89, 98, 70)), color(hsl.integer(100, 92, 83)), noise.mul(0.35).add(0.48))
  const flesh = mix(pulp, color(hsl.integer(99, 78, 89)), membrane)
  material.colorNode = mix(flesh, color(hsl.integer(85, 99, 66)), r.smoothstep(0.922, 0.949))
  material.normalNode = heightNormal(noise.mul(0.00016).sub(membrane.mul(0.00028)).mul(visibleDetail(p.fwidth().length(), 0.12)))
  return material
}
function lemon(detail: number) {
  const radius = 0.034
  const g = loft([[0.95, 0.0065], [1, 0.0054], [1, 0.0008], [0.96, 0]], 24 * detail, ([r, y], u) => [radius * r * Math.sin(u), y, radius * r * Math.cos(u)])
  return planarUV(g, radius, radius)
}
