import type {LatticePoint} from '#src/lib/gallery/curios/lattice.ts'
import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'

import {lerp} from 'math'
import {attribute, color, mix, mx_noise_float, mx_worley_noise_float_2d, positionGeometry, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import latticeGeometry, {ring} from '#src/lib/gallery/curios/lattice.ts'
import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import Dish from '../base/Dish.ts'

const heel = -0.114
const firstCut = 0.048
const scores = [-0.057, 0.003]
const spread = (z: number) => Math.sqrt(Math.max(0, 1 - (z / -heel) ** 2))
const widthAt = (z: number) => 0.114 * spread(z) ** 0.9
const heelLift = (z: number) => (z < 0 ? 0.032 * (1 - spread(z)) ** 2 : 0)
const heightAt = (z: number) => 0.118 * spread(z) ** 0.86
/** The scored boule left on the board, with one cut face. */
function breadGeometry(detail: number) {
  const around = 32 * detail
  // The cut slopes slightly back through the boule, so light rakes across the crumb.
  const cutBack = (z: number, y: number) => y * 0.23 * Math.max(0, (z + 0.006) / (firstCut + 0.006))
  const point = (z: number, angle: number, scale = 1, crumb = 0): LatticePoint => {
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const dome = Math.max(0, c)
    const width = widthAt(z)
    const height = heightAt(z)
    const irregular = 1 + 0.019 * Math.sin(3 * angle + 31 * z) + 0.012 * Math.cos(7 * angle - 21 * z)
    // Round at the shoulders, flat where it sat on the baking stone.
    let y = height * (c > 0 ? 0.23 + 0.77 * c : 0.23 * Math.max(0, 1 + 1.65 * c))
    const x = s * width * irregular
    let depth = z
    let split = 0
    let ear = 0
    // Bend the score rows diagonally across the dome. Keep the end face planar where the knife cut it.
    const warp = dome * Math.min(1, (z - heel) / 0.023, (firstCut - z) / 0.023)
    depth += (x * 0.34 + s * s * 0.013 + 0.0014 * Math.sin(s * 17)) * warp
    for (const [i, center] of scores.entries()) {
      const span = dome * Math.max(0, 1 - ((s + (i ? -0.12 : 0.1)) / (i ? 0.8 : 0.95)) ** 2)
      const across = (z - center) / (0.012 * (0.2 + 0.8 * span))
      const cut = Math.exp(-(across ** 4) * 1.8) * Math.min(1, span * 2.4)
      const lip = Math.exp(-(((across + 1) / 0.36) ** 2)) * span
      split = Math.max(split, cut)
      ear = Math.max(ear, lip)
      // The knife lifts an ear of thin crust over one side of the torn seam. It crisps darker than the crumb in the opening.
      y += 0.011 * lip - 0.006 * cut
      depth += 0.002 * lip
    }
    const rise = heelLift(z) + height * 0.35 + (y * irregular - height * 0.35) * scale
    return {
      position: [x * scale, rise, depth - cutBack(z, rise)],
      values: [crumb, split, ear],
    }
  }
  const ends = [heel + 0.001, -0.107, -0.098, -0.082, ...scores.flatMap(z => [-0.018, -0.012, -0.008, -0.003, 0.003, 0.009, 0.017].map(offset => z + offset)), 0.034, firstCut]
  const sections = ends.flatMap((z, i) => Array.from({length: i ? detail : 1}, (_, j) => (i ? lerp(ends[i - 1], z, (j + 1) / detail) : z)))
  const rows = sections.map(z => ring(around, a => point(z, a)))
  const cutRings = (z: number) => [0.962, 0.95].map((r, i) => ring(around, a => point(z, a, r, i)))
  rows.push(...cutRings(firstCut))
  const center = (z: number, crumb: number): LatticePoint => ({
    position: [0, heightAt(z) * 0.35, z - cutBack(z, heightAt(z) * 0.35)],
    values: [crumb, 0, 0],
  })
  return latticeGeometry(rows, {
    start: {
      position: [0, heelLift(heel), heel],
      values: [0, 0, 0],
    },
    end: center(firstCut, 1),
    extra: {
      name: 'breadSurface',
      size: 3,
    },
  })
}
/** Flour clings to the unbroken blistered crust. Only the cut faces expose the irregular large gas pockets and finer pores beneath them. */
function breadMaterial() {
  const material = new MeshStandardNodeMaterial({roughness: 0.89})
  const surface = attribute<'vec3'>('breadSurface', 'vec3')
  const [cut, split] = [surface.x, surface.y]
  const p = positionGeometry
  const grain = mx_noise_float(p.mul(1250))
  const baked = mx_noise_float(p.mul(63)).mul(0.5).add(0.5)
  // The banneton leaves faint concentric coils in the flour, broken where the loaf sprang open along the scores.
  const coil = p.xz.mul(vec2(1, 0.94)).length().mul(870).add(baked.mul(2.2)).cos().smoothstep(0.35, 0.94)
  const dust = baked.mul(0.35).add(coil.mul(0.085)).add(mx_noise_float(p.mul(378)).mul(0.38)).add(grain.mul(0.27)).smoothstep(0.07, 0.81)
  const flour = dust.mul(split.oneMinus()).mul(p.y.smoothstep(0.01, 0.084).mul(0.35).add(0.65))
  const crust = mix(mix(color(0x79_42_21), color(0xBF_79_3B), baked), color(0xE4_D1_AD), flour.mul(0.61))
  const toasted = mix(crust, color(0x65_34_19), surface.z.mul(0.81))
  const torn = mix(color(0xBA_80_42), color(0xF2_CE_86), mx_noise_float(p.mul(vec3(220, 70, 680))).mul(0.46).add(0.5))
  // Big, stretched fermentation pockets interspersed with small bubbles, with a warm wall visible just inside each mouth.
  const cell = p.xy.mul(vec2(57, 91)).add(p.y.mul(19)).add(p.z.mul(46)).add(mx_noise_float(p.mul(125)).mul(0.46))
  const distance = mx_worley_noise_float_2d(cell).sub(baked.mul(0.33))
  const coarse = distance.smoothstep(0.25, 0.015)
  const pores = mx_worley_noise_float_2d(cell.mul(3.2)).smoothstep(0.38, 0.11)
  const holes = coarse.max(pores.mul(0.48)).mul(visibleDetail(p.fwidth().length(), 0.012))
  const crumb = mix(mix(color(0xEB_CC_A1), color(0xFF_EB_C6), baked), color(0xBE_94_6E), holes)
  material.colorNode = mix(mix(toasted, torn, split), crumb, cut)
  material.normalNode = heightNormal(grain.mul(0.00023).sub(cut.mul(holes).mul(0.00094)))
  return material
}

export default class Sourdough extends Dish {
  readonly id = 'sourdough'
  readonly mass = 0.68
  readonly reach = 0.25
  readonly scales = [0.8, 1, 1.5] as const
  readonly shapes: ReadonlyArray<PickupShape> = [
    {
      kind: 'box',
      size: [0.209, 0.106, 0.15],
      position: [0, 0.053, -0.035],
      border: 0.028,
    },
  ]
  readonly title = 'Sourdough boule'

  createModel(detail = 1) {
    return new PickupModel([{
      name: 'sourdough-boule',
      geometry: breadGeometry(detail),
      material: breadMaterial(),
    }])
  }
}
