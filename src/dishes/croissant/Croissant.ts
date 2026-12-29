import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'
import type {Vec3} from 'math'

import hsl from 'okhsl'
import {attribute, float, mix, mx_noise_float, positionLocal, vec3} from 'three/tsl'
import {Color, Float32BufferAttribute, MeshStandardNodeMaterial} from 'three/webgpu'

import latticeGeometry, {ring} from '#src/lib/gallery/curios/lattice.ts'
import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import Dish from '../base/Dish.ts'
import {tintedPoint, vertexColor} from '../lib/pigment.ts'

const crumb = new Color(hsl.integer(85, 79, 84))
const gold = new Color(hsl.integer(68, 94, 65))
const baked = new Color(hsl.integer(48, 86, 45))
/** Flour and stretched pores between the torn sheets of the croissant. */
function crust() {
  const material = new MeshStandardNodeMaterial({roughness: 0.43})
  const p = positionLocal
  const chips = mx_noise_float(p.mul(vec3(790, 1060, 240)))
  const visible = visibleDetail(p.fwidth().length(), 0.0035)
  const flour = chips.smoothstep(0.35, 0.82).mul(visible)
  const freckles = mx_noise_float(p.mul(108)).mul(0.14).add(1)
  const dough = mix(attribute<'vec3'>('color', 'vec3').mul(freckles), vec3(...crumb), flour.mul(0.25))
  const grain = chips.mul(visible).mul(0.00015)
  const fold = attribute<'float'>('fold', 'float')
  const strata = fold.add(freckles.sub(1).mul(0.18)).mul(30 * Math.PI).cos().smoothstep(-0.4, 0.85)
  const edge = float(1).sub(fold.fract().mul(2).sub(1).abs()).smoothstep(0, 0.65).oneMinus()
  const flakes = strata.mul(edge).mul(visibleDetail(fold.fwidth(), 1 / 15))
  material.colorNode = mix(dough, vec3(...crumb), flakes.mul(0.36))
  material.normalNode = heightNormal(grain.add(flakes.mul(0.00021)))
  return material
}
/** A section perpendicular to the crescent’s spine, from its left horn to its right. */
function crescent(t: number, out: number, y: number): Vec3 {
  const sin = Math.sin(t * 2.11)
  const cos = Math.cos(t * 2.11)
  const normal = Math.hypot(0.073 * sin, 0.084 * cos)
  return [0.084 * sin + out * 0.073 * sin / normal, y, 0.073 * (cos - (1 + Math.cos(2.11)) / 2) + out * 0.084 * cos / normal]
}
const tip = (t: number) => tintedPoint(crescent(t, 0, 0.0008), baked)

export default class Croissant extends Dish {
  readonly id = 'croissant'
  readonly mass = 0.085
  readonly reach = 0.18
  readonly scales = [0.9, 1.1, 1.6] as const
  readonly shapes: ReadonlyArray<PickupShape> = [
    {
      kind: 'box',
      size: [0.115, 0.063, 0.065],
      border: 0.025,
      position: [0, 0.0315, 0.038],
    },
    ...[-1, 1].map((side): PickupShape => ({
      kind: 'box',
      size: [0.04, 0.037, 0.09],
      border: 0.015,
      position: [side * 0.075, 0.0185, -0.003],
      rotation: [0, -side * 0.18, 0],
    })),
  ]
  readonly title = 'Butter croissant'

  createModel(detail = 1) {
    const along = 56 * detail
    const rows = Array.from({length: along + 1}, (_, i) => {
      const s = i / along
      // Rings follow the edge of the rolled sheet, skewed around the section like the layers themselves. This keeps the lip crisp without separate, intersecting pieces of pastry.
      const band = Math.min(6, Math.floor(s * 7))
      const phase = s * 7 - band
      // Folded back toward each horn; the large central flap has a lip on both edges.
      const seam = Math.min(phase, 1 - phase)
      const inward = band === 3 ? seam : (band < 3 ? phase : 1 - phase)
      const lip = Math.exp(-(((inward - 0.125) / 0.135) ** 2))
      const fold = 1 - 0.12 * Math.exp(-((seam / 0.16) ** 2)) + 0.115 * lip
      return ring(16 * detail, a => {
        // The middle flap is broad across the crown, but narrows to a triangle on the outer face. The wraps either side fan away from it.
        const outer = Math.max(0, Math.cos(a - 0.24))
        const flap = 0.38 - 0.28 * outer ** 2
        const seams = [-1, -0.83, -0.62, -flap, flap, 0.62, 0.83, 1]
        const t = seams[band] + phase * (seams[band + 1] - seams[band]) + (0.054 * Math.sin(a + 0.4) + 0.022 * Math.sin(2 * a)) * Math.sin(Math.PI * s)
        const taper = 0.026 + 0.974 * Math.max(0, Math.cos(t * Math.PI / 2)) ** 0.8
        const r = taper * fold
        const up = Math.sin(a)
        const skin = gold.clone().lerp(baked, Math.max(0, up) * 0.83 + 0.15 * Math.abs(t)).lerp(crumb, lip * (0.22 + 0.35 * Math.abs(Math.cos(a))))
        const point = crescent(t, 0.043 * r * Math.cos(a), 0.034 * r * (1 + up))
        return tintedPoint(point, skin)
      })
    })
    const geometry = latticeGeometry(rows, {
      start: tip(-1.006),
      end: tip(1.006),
      extra: vertexColor,
    })
    const folds = rows.flatMap((row, i) => row.map(() => i / along * 7))
    geometry.setAttribute('fold', new Float32BufferAttribute([...folds, 0, 7], 1))
    return new PickupModel([{
      name: 'laminated-crescent',
      geometry,
      material: crust(),
    }])
  }
}
