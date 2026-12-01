import type {CurioShape} from '#src/lib/gallery/curios/base/Curio.ts'

import hsl from 'okhsl'
import {attribute, float, mix, mx_noise_float, positionLocal, vec3} from 'three/tsl'
import {Color, Float32BufferAttribute, MeshStandardNodeMaterial} from 'three/webgpu'

import {CurioModel} from '#src/lib/gallery/curios/base/Curio.ts'
import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'
import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import PlatedFood from './PlatedFood.ts'
import {onBend, ring, tau, tinted, turned, vertexColor} from './surfaces.ts'

const crumb = new Color(hsl.integer(85, 79, 84))
const gold = new Color(hsl.integer(68, 94, 65))
const baked = new Color(hsl.integer(48, 86, 45))
const chestnut = new Color(hsl.integer(40, 75, 35))
/** A porous crust with flecks of flour. On the croissant the pores stretch sideways into much thinner laminations. */
function crust(flaky: boolean) {
  const material = new MeshStandardNodeMaterial({roughness: flaky ? 0.43 : 0.41})
  const p = positionLocal
  const chips = mx_noise_float(p.mul(flaky ? vec3(790, 1060, 240) : vec3(570, 620, 570)))
  const visible = visibleDetail(p.fwidth().length(), 0.0035)
  const flour = chips.smoothstep(0.35, 0.82).mul(visible)
  const freckles = mx_noise_float(p.mul(108)).mul(0.14).add(1)
  const dough = mix(attribute<'vec3'>('color', 'vec3').mul(freckles), vec3(...crumb), flour.mul(flaky ? 0.25 : 0.18))
  const grain = chips.mul(visible).mul(flaky ? 0.00015 : 0.00013)
  if (flaky) {
    // Fine torn sheets on the rim of each broad fold, curving with the dough rather than running straight across the horns.
    const fold = attribute<'float'>('fold', 'float')
    const strata = fold.add(freckles.sub(1).mul(0.18)).mul(15 * tau).cos().smoothstep(-0.4, 0.85)
    const edge = float(1).sub(fold.fract().mul(2).sub(1).abs()).smoothstep(0, 0.65).oneMinus()
    const flakes = strata.mul(edge).mul(visibleDetail(fold.fwidth(), 1 / 15))
    material.colorNode = mix(dough, vec3(...crumb), flakes.mul(0.36))
    material.normalNode = heightNormal(grain.add(flakes.mul(0.00021)))
  } else {
    material.colorNode = dough
    material.normalNode = heightNormal(grain)
  }
  return material
}
const crescent = (t: number, out: number, y: number) => onBend(t, 2.11, 0.084, 0.073, out, y)
const tip = (t: number) => tinted(crescent(t, 0, 0.0008), baked)

export class Croissant extends PlatedFood {
  readonly id = 'croissant'
  readonly mass = 0.085
  readonly reach = 0.18
  readonly shapes: ReadonlyArray<CurioShape> = [
    {
      kind: 'box',
      size: [0.115, 0.063, 0.065],
      border: 0.025,
      position: [0, 0.0315, 0.038],
    },
    ...[-1, 1].map((side): CurioShape => ({
      kind: 'box',
      size: [0.04, 0.037, 0.09],
      border: 0.015,
      position: [side * 0.075, 0.0185, -0.003],
      rotation: [0, -side * 0.18, 0],
    })),
  ]
  readonly title = 'Butter croissant'

  constructor() {
    super('pastries', -0.024, 0.048, [0, -0.3, 0])
  }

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
        return tinted(point, skin)
      })
    })
    const geometry = latticeGeometry(rows, {
      start: tip(-1.006),
      end: tip(1.006),
      extra: vertexColor,
    })
    const folds = rows.flatMap((row, i) => row.map(() => i / along * 7))
    geometry.setAttribute('fold', new Float32BufferAttribute([...folds, 0, 7], 1))
    return new CurioModel([{
      name: 'laminated-crescent',
      geometry,
      material: crust(true),
    }])
  }
}

/** Brioche à tête: a butter-yellow fluted base, an egg-washed shoulder and a second dome where the little knot of dough rose out of it. */
export class Brioche extends PlatedFood {
  readonly id = 'brioche'
  readonly mass = 0.095
  readonly reach = 0.14
  readonly shapes: ReadonlyArray<CurioShape> = [{
    kind: 'cylinder',
    radius: 0.055,
    height: 0.059,
    border: 0.016,
    position: [0, 0.0295, 0],
  }, {
    kind: 'ball',
    radius: 0.026,
    position: [0, 0.065, 0],
  }]
  readonly title = 'Brioche à tête'

  constructor() {
    super('pastries', 0.04, -0.071)
  }

  createModel(detail = 1) {
    // Radius, height, depth of the mold’s flutes and the bake at that height.
    const profile = [
      [0.007, 0.093, 0, chestnut],
      [0.019, 0.09, 0.01, baked],
      [0.026, 0.084, 0.01, baked],
      [0.03, 0.076, 0.02, gold],
      [0.029, 0.071, 0.02, gold],
      [0.023, 0.065, 0.03, crumb],
      [0.033, 0.063, 0.04, baked],
      [0.046, 0.06, 0.07, baked],
      [0.056, 0.052, 0.08, gold],
      [0.059, 0.043, 0.1, gold],
      [0.057, 0.038, 0.11, crumb],
      [0.054, 0.033, 0.12, gold],
      [0.047, 0.006, 0.13, gold],
      [0.044, 0.001, 0.11, baked],
      [0.042, 0, 0.1, baked],
    ] as const
    const geometry = turned(54 * detail, profile.map(([r, y, depth, tint]) => a => {
      const valley = (0.5 + 0.5 * Math.cos(9 * a + y * 18)) ** 2
      return [r * (1 - depth * valley) * (1 + 0.024 * Math.sin(3 * a + y * 21)), y * (1 - depth * 0.48 * valley), tint.clone().lerp(crumb, depth * valley * 3)]
    }))
    return new CurioModel([{
      name: 'fluted-brioche',
      geometry,
      material: crust(false),
    }])
  }
}
