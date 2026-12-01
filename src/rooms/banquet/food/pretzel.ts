import type {Vec3} from '#src/lib/gallery/types.ts'

import hsl from 'okhsl'
import {attribute, color, float, mix, mx_noise_float, positionGeometry} from 'three/tsl'
import {BoxGeometry, CatmullRomCurve3, Color, DoubleSide, OctahedronGeometry, Vector3} from 'three/webgpu'

import {CurioModel} from '#src/lib/gallery/curios/base/Curio.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {finish, interval, loft, sheet, tinted} from './model.ts'

/** The two arms make a full turn around each other: at each crossing one is a whole rope thickness above the other. y is extra lift above the baking sheet. */
function arm(side: number) {
  const points: Array<Vec3> = [
    [-0.054, 0.016, 0.048],
    [-0.039, 0.013, 0.034],
    ...interval(6).map((t): Vec3 => [-0.011 * Math.cos(2 * Math.PI * t), 0.011 + side * 0.01 * Math.sin(2 * Math.PI * t), 0.022 - 0.054 * t]),
    [-0.035, 0.001, -0.053],
    [-0.064, 0, -0.057],
    [-0.089, 0, -0.04],
    [-0.097, 0, -0.011],
    [-0.083, 0, 0.022],
    [-0.048, 0, 0.05],
    [0, 0, 0.061],
  ]
  return points.map(([x, y, z]) => new Vector3(x * side, y, z))
}
const strand = new CatmullRomCurve3([...arm(1), ...arm(-1).toReversed().slice(1)])
const shiftZ = -0.034
export default function pretzelAndRadishes(detail: number) {
  const sections = interval(52 * detail).map(section)
  const dough = loft(sections, 10 * detail, (at, u) => at(u))
  const gold = new Color(hsl.integer(65, 84, 64))
  const brown = new Color(hsl.integer(48, 89, 42))
  tinted(dough, (_x, _y, _z, i) => gold.clone().lerp(brown, Math.min(1, 0.63 + 0.48 * Math.cos(i * 2 * Math.PI / (10 * detail)))))
  const salt = new Color(hsl.integer(92, 12, 96))
  const grains = Array.from({length: 20}, (_, i) => {
    const t = 0.024 + 0.95 * ((0.71 + i * 0.618034) % 1)
    const angle = 0.98 * Math.sin(i * 17.31 + 1)
    const [x, y, z] = section(t)(angle)
    const width = 0.0024 + 0.0019 * Math.cos(i * 11.8) ** 2
    const crystal = i % 2 ? new BoxGeometry(width, width, width) : new OctahedronGeometry(width * 0.76)
    crystal.scale(1, 0.76, 1.18)
    return tinted(crystal, salt).rotateX(angle + i * 1.4).rotateY(i * 6.7).rotateZ(i * 0.86).translate(x, y + width * 0.14, z)
  })
  const garnish = finish(0.3, true)
  garnish.side = DoubleSide
  return new CurioModel([
    {
      name: 'twisted-pretzel',
      geometry: dough,
      material: crust(),
    },
    {
      name: 'salt-and-radishes',
      geometry: mergeParts([...grains, radish(detail, -0.026, 0.072, 2.75, 1), radish(detail, 0.06, 0.057, -1.57, 0.86)]),
      material: garnish,
    },
  ])
}
/** Section normal to the strand in plan: thick at the slash in the belly, thin at the twist, with the underside flattened. */
function section(t: number) {
  const p = strand.getPoint(t)
  const tangent = strand.getTangent(t)
  const side = new Vector3(tangent.z, 0, -tangent.x)
  side.normalize()
  const up = tangent.cross(side)
  const radius = (0.0075 + 0.0098 * Math.exp(-(((t - 0.5) / 0.17) ** 2))) * (0.52 + 0.48 * Math.min(1, t * 71, (1 - t) * 71))
  const slash = 0.0038 * Math.exp(-(((t - 0.5) / 0.051) ** 4))
  return (angle: number): Vec3 => {
    const w = radius * Math.sin(angle)
    const h = radius * 0.84 * Math.cos(angle) - slash * Math.max(0, Math.cos(angle)) ** 15
    return [p.x + side.x * w + up.x * h, Math.max(0, p.y + radius * 0.76 + up.y * h), p.z + side.z * w + up.z * h + shiftZ]
  }
}
function crust() {
  const material = finish(0.28)
  const p = positionGeometry
  const marbling = mx_noise_float(p.mul(112))
  const freckle = mx_noise_float(p.mul(1300)).mul(visibleDetail(p.fwidth().length(), 0.0017))
  const browned = mix(attribute<'vec3'>('color', 'vec3'), color(hsl.integer(42, 85, 32)), marbling.mul(0.4).add(0.25).clamp())
  // The cut springs open in the oven. Pale crumb follows the curve of the swollen belly, stopping short of its shoulders.
  const b = p.z.sub(shiftZ + 0.062).add(p.x.pow2().mul(4.65)).add(marbling.mul(0.0027)).add(freckle.mul(0.00052))
  const split = float(1).sub(b.div(0.0038).pow2().add(p.x.div(0.051).pow2()).smoothstep(0.66, 1.16)).mul(p.y.smoothstep(0.013, 0.021))
  material.colorNode = mix(browned, color(hsl.integer(74, 73, 78)).mul(freckle.mul(0.13).add(1)), split)
  material.roughnessNode = float(0.21).add(split.mul(0.52)).add(marbling.mul(0.065))
  material.normalNode = heightNormal(freckle.mul(0.00014).add(marbling.mul(0.0002)).sub(split.mul(0.0008)))
  return material
}
function radish(detail: number, x: number, z: number, yaw: number, size: number) {
  // From the stalk scar to the curving ivory taproot. The bulb lies on one cheek rather than balancing on its root.
  const rings = [
    [-0.02, 0.028, 0.003, 0.003, 0],
    [-0.019, 0.025, 0.012, 0.011, 0],
    [-0.013, 0.023, 0.019, 0.019, 0],
    [-0.003, 0.021, 0.022, 0.021, 0],
    [0.007, 0.0195, 0.02, 0.0195, 0],
    [0.017, 0.015, 0.014, 0.013, 0.001],
    [0.025, 0.009, 0.005, 0.005, 0.002],
    [0.03, 0.006, 0.0019, 0.0017, 0.003],
    [0.049, 0.001, 0.00035, 0.00032, 0.008],
  ]
  const bulb = loft(rings, 14 * detail, ([along, y, rx, ry, bend], u) => [bend + rx * Math.sin(u), y + ry * Math.cos(u), along])
  const scarlet = new Color(hsl.integer(16, 94, 48))
  const pink = new Color(hsl.integer(4, 87, 67))
  const white = new Color(hsl.integer(85, 28, 91))
  tinted(bulb, (px, py, pz) => scarlet.clone().lerp(pink, Math.min(1, Math.max(0, pz * 26 + 0.24 - py * 5))).lerp(white, Math.min(1, Math.max(0, (pz - 0.012 + px * 0.21) * 70))))
  const green = new Color(hsl.integer(136, 68, 34))
  const rib = new Color(hsl.integer(116, 68, 67))
  const leaves = (size === 1 ? [-0.81, 0.14, 0.92] : [-0.67, 0.45]).map((turn, leaf) => {
    const blade = sheet(7 * detail, 4, (t, v) => {
      const side = [-1, -0.11, 0, 0.11, 1][Math.round(v * 4)]
      const lamina = Math.sin(Math.PI * t) ** 0.75 * (0.85 - 0.16 * Math.cos(t * 7 * Math.PI + side)) * Math.min(1, t ** 2 * 10)
      const curl = 0.022 * Math.sin(t * Math.PI * 0.95) + t * (0.016 - 0.009 * leaf)
      return [side * (0.0005 + lamina * 0.013) + 0.011 * t ** 2, curl + lamina * (1 - Math.abs(side) + side * t * 1.3) * 0.005, -t * (0.047 - leaf * 0.005)]
    })
    return tinted(blade, (_px, _py, _pz, i) => green.clone().lerp(rib, i % 5 === 2 ? 0.9 : 0.08 + 0.12 * (Math.floor(i / 5) % 2))).rotateY(turn).translate(0, 0.028, -0.019)
  })
  return mergeParts([bulb, ...leaves]).scale(size, size, size).rotateY(yaw).translate(x, 0, z)
}
