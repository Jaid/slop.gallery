import hsl from 'okhsl'
import {attribute, color, float, mix, mx_noise_float, mx_worley_noise_vec2, positionGeometry, uv, vec2, vec3} from 'three/tsl'
import {Float32BufferAttribute, SphereGeometry} from 'three/webgpu'

import {CurioModel} from '#src/lib/gallery/curios/base/Curio.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {heightNormal, inside, visibleDetail} from '#src/lib/materials/filters.ts'

import {finish, loft, planarUV} from './model.ts'

/** A rounded oblong, broader across the shoulders of the slice than down at its tail. */
const oblong = (v: number) => Math.sign(v) * Math.abs(v) ** 0.71
export default function sushi(detail: number) {
  const pieces = [nigiri(detail, true, -0.052, 0.031, 0.22), nigiri(detail, false, -0.047, -0.04, 0.08)]
  const grain = rice()
  const riceMaterial = finish(0.41)
  // The cut rolls face the lamps; the rice tucked under a slice catches mostly bounced light.
  riceMaterial.envMapIntensity = 0.8
  riceMaterial.colorNode = grain.color
  riceMaterial.normalNode = heightNormal(grain.relief)
  return new CurioModel([
    {
      name: 'nigiri-rice',
      geometry: mergeParts(pieces.map(piece => piece.bed)),
      material: riceMaterial,
    },
    {
      name: 'salmon-and-tuna',
      geometry: mergeParts(pieces.map(piece => piece.flesh)),
      material: sashimiMaterial(),
    },
    {
      name: 'cut-maki',
      geometry: mergeParts([maki(detail, 0.043, -0.049, 0.032, 0.72), maki(detail, 0.081, 0, 0.035, -0.85), maki(detail, 0.044, 0.052, 0.0325, 0.18)]),
      material: cutRollMaterial(),
    },
  ])
}

function nigiri(detail: number, salmon: boolean, x: number, z: number, yaw: number) {
  const sides = 20 * detail
  const bed = loft([[0.029, 0.62], [0.026, 0.91], [0.02, 1], [0.009, 1], [0.003, 0.96], [0, 0.81]], sides, ([y, r], u) => {
    const lump = 1 + 0.026 * Math.sin(u * 7 + y * 87) + 0.021 * Math.cos(u * 9 - y * 95)
    return [0.044 * r * lump * oblong(Math.sin(u)), y, 0.021 * r * lump * oblong(Math.cos(u))]
  })
  // A few whole kernels break the silhouette of the pressed rice. The finer grains are relief, not meshes.
  const kernels = Array.from({length: 5}, (_, i) => {
    const u = i * 2.4 + (salmon ? 1.2 : 0)
    const g = new SphereGeometry(0.0025, 5 * detail, 3 * detail)
    g.scale(1, 0.6, 0.57).rotateZ(Math.sin(u)).rotateY(u)
    g.deleteAttribute('uv')
    return g.translate(0.044 * oblong(Math.sin(u)), 0.008 + 0.01 * (0.5 + 0.5 * Math.cos(i * 16)), 0.021 * oblong(Math.cos(u)))
  })
  const flesh = loft([[0.038, 0.54], [0.037, 0.84], [0.033, 0.98], [0.028, 1], [0.0245, 0.94]], 22 * detail, ([y, r], u) => {
    const along = r * oblong(Math.sin(u))
    const across = r * oblong(Math.cos(u))
    const droop = 0.013 * Math.abs(along) ** 2.7 + 0.005 * across ** 2
    return [0.052 * along, y - droop + 0.0012 * Math.sin(u * 3) * r, 0.024 * across * (1 - 0.16 * along) + 0.003 * along ** 2]
  })
  const fat = new Float32Array(flesh.getAttribute('position').count)
  flesh.setAttribute('fat', new Float32BufferAttribute(fat.fill(salmon ? 1 : 0), 1))
  planarUV(flesh, 0.052, 0.024)
  return {
    bed: mergeParts([bed, ...kernels]).rotateY(yaw).translate(x, 0, z),
    flesh: flesh.rotateY(yaw).translate(x, 0, z),
  }
}
/** Short pearly grains packed together. The relief flattens once a grain no longer spans a pixel. */
function rice() {
  const p = positionGeometry
  const cells = mx_worley_noise_vec2(vec2(p.x.add(p.y.mul(0.82)).mul(230), p.z.add(p.y.mul(0.36)).sub(p.x.mul(0.23)).mul(460)))
  const kernel = cells.y.sub(cells.x).smoothstep(0.025, 0.52)
  const grain = mix(float(0.65), kernel, visibleDetail(p.fwidth().length(), 0.005))
  return {
    color: mix(color(hsl.integer(87, 16, 82)), color(hsl.integer(95, 25, 98)), grain),
    relief: grain.mul(0.00034),
  }
}
function sashimiMaterial() {
  const material = finish(0.22)
  const p = uv()
  // Fat seams bend round the loin and come up on its cut edge; a fine vein follows the thick ribbon.
  const fat = attribute<'float'>('fat', 'float')
  const phase = mix(p.x.mul(27).add(p.y.mul(8)), p.x.mul(15).add(p.y.mul(4.3)).add(p.y.pow2().mul(2.2)).add(p.x.mul(3.2).sin().mul(1.3)), fat)
  const ribbon = phase.cos().smoothstep(0.8, 0.99).add(phase.add(0.82).cos().smoothstep(0.965, 0.998).mul(0.24)).mul(visibleDetail(p.fwidth().length(), 0.36))
  const mottle = mx_noise_float(positionGeometry.mul(190))
  const flesh = mix(color(hsl.integer(14, 77, 52)), color(hsl.integer(41, 96, 65)), fat).mul(mottle.mul(0.11).add(1))
  material.colorNode = mix(flesh, color(hsl.integer(60, 67, 87)), ribbon.mul(mix(float(0.095), float(0.72), fat)))
  material.normalNode = heightNormal(ribbon.mul(-0.00018))
  return material
}
function maki(detail: number, x: number, z: number, height: number, yaw: number) {
  const radius = 0.0265
  const g = loft([[0.48, 0.995], [0.93, 0.967], [0.972, 1], [1, 0.98], [1, 0.83], [0.99, 0.08], [0.94, 0]], 22 * detail, ([r, h], u) => {
    const crinkle = 1 + 0.016 * Math.sin(u * 5 + h) + 0.011 * Math.cos(u * 8)
    return [radius * r * crinkle * Math.sin(u), height * h * (1 + 0.017 * Math.cos(u * 3)), radius * r * crinkle * Math.cos(u)]
  })
  return planarUV(g, radius, radius).rotateY(yaw).translate(x, 0, z)
}
function cutRollMaterial() {
  const material = finish(0.38)
  const p = uv()
  const grain = rice()
  const crinkle = mx_noise_float(positionGeometry.mul(vec3(730, 275, 730)))
  const edge = p.length().add(crinkle.mul(0.016)).smoothstep(0.914, 0.954)
  const kelp = mix(color(hsl.integer(147, 38, 9)), color(hsl.integer(128, 32, 24)), crinkle.mul(0.55).add(0.46))
  // Three batons under the knife: salmon, cucumber skin and its pale center, and a wedge of avocado.
  const filling = (x: number, y: number, rx: number, ry: number) => {
    const d = p.sub(vec2(x, y)).abs().sub(vec2(rx, ry))
    return inside(d.max(0).length().add(d.x.max(d.y).min(0)).sub(0.095).add(crinkle.mul(0.043)))
  }
  const salmon = filling(-0.19, 0.045, 0.13, 0.28)
  const cucumber = filling(0.165, -0.17, 0.062, 0.14)
  const avocado = filling(0.143, 0.21, 0.09, 0.083)
  const rind = mix(color(hsl.integer(145, 71, 34)), color(hsl.integer(110, 63, 76)), p.x.smoothstep(0.08, 0.17))
  const face = mix(mix(mix(grain.color, color(hsl.integer(41, 91, 67)), salmon), rind, cucumber), color(hsl.integer(103, 76, 77)), avocado)
  material.colorNode = mix(face, kelp, edge)
  material.roughnessNode = mix(float(0.42).sub(salmon.max(cucumber).mul(0.17)), float(0.22).add(crinkle.mul(0.09)), edge)
  material.normalNode = heightNormal(mix(mix(grain.relief, float(0.0008), salmon.max(cucumber).max(avocado)), crinkle.mul(0.00035), edge))
  return material
}
