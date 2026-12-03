import type {FloorPolygon} from '../../floorPolygons.ts'
import type {Vec3} from '../../types.ts'
import type {CurioShape} from '../base/Curio.ts'
import type {LatticePoint} from '../lattice.ts'

import {atan, attribute, color, mix, mx_noise_float, positionGeometry, vec3} from 'three/tsl'
import {Color, MeshStandardNodeMaterial, SplineCurve, Vector2} from 'three/webgpu'

import {mergeParts} from '#src/lib/geometry.ts'
import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {clipPolygon} from '../../floorPolygons.ts'
import {CurioModel} from '../base/Curio.ts'
import PlatedFood from '../base/PlatedFood.ts'
import {coloredLattice, ring, tint} from './mesh.ts'
import WetGlaze from './WetGlaze.ts'

const radius = 0.062
const cutHeight = 0.054
const pith = tint(0xFF_DF_AD)
const peel = tint(0xBA_2D_34)
const blush = tint(0xCF_50_41)
const garnet = tint(0x71_17_29)
const chambers = 5
/** A longitudinal cut, tipped toward the diner. The leathery shell is a little squared off toward the calyx. */
function fruitPoint(r: number, a: number, y: number): Vec3 {
  const lobes = 1 - 0.035 * Math.cos(5 * a - 0.4) + 0.013 * Math.sin(3 * a)
  const x = radius * r * Math.sin(a) * lobes
  const z = radius * r * Math.cos(a) * lobes * 1.07
  return [x, y * (1 - 4.6 * z), z]
}
const twist = (r: number, seed: number) => 0.22 * Math.sin(r * 3.8 + seed) - 0.1 * r
type Point = FloorPolygon[number]
/** The pale core branches into membranes; the five dark seed beds reach almost to the rind. */
function rind(detail: number, seed: number) {
  const n = chambers * 5 * detail
  const face = [0.12, 0.53, 0.892].map(r => ring(n, a => {
    const membrane = Math.cos(a * chambers) > 0.995 || r === 0.12 || r === 0.892
    return {
      position: fruitPoint(r, a + twist(r, seed), cutHeight),
      values: membrane ? pith : garnet,
    }
  }))
  const profile = [[0.953, cutHeight, pith], [0.983, cutHeight, blush], [1, cutHeight - 0.001, peel], [0.986, 0.034, blush], [0.865, 0.018, peel], [0.615, 0.006, blush], [0.32, 0, peel]] as const
  return coloredLattice([...face, ...profile.map(([r, y, pigment]) => ring(n, a => ({
    position: fruitPoint(r, a + twist(0.892, seed), y),
    values: pigment,
  })))], {
    position: [0, cutHeight, 0],
    values: pith,
  }, {
    position: [0, 0, 0],
    values: peel,
  })
}
/** The dried blossom end, a leathery crown with five pointed sepals around an open throat. */
function calyx(detail: number) {
  const dried = tint(0x87_48_25)
  const rows = [[0.008, 0.002, 0, garnet], [0.011, 0.012, 0.011, dried], [0.014, 0.012, 0.011, blush], [0.009, 0.008, 0, peel], [0.013, 0, 0, peel]] as const
  return coloredLattice(rows.map(([r, y, tooth, pigment]) => ring(20 * detail, a => ({
    position: [r * Math.sin(a), y + tooth * ((1 + Math.cos(a * 5)) / 2) ** 2, r * Math.cos(a)],
    values: pigment,
  }))), {
    position: [0, 0.001, 0],
    values: garnet,
  }).rotateX(-1.47).translate(0, 0.049, -0.06)
}
const polar = (r: number, a: number): Point => [r * Math.sin(a), r * Math.cos(a)]
/** Each aril yields to its neighbors as it grows: clip its footprint at their bisectors inside one chamber, then swell a glossy shoulder out above the cut. The narrow gaps between chambers expose the pith. */
function arils(detail: number, seed: number) {
  const parts = []
  const sector = 2 * Math.PI / chambers
  for (let lobe = 0; lobe < chambers; lobe++) {
    const angle = sector * lobe
    const margin = 0.036
    const bounds = [polar(0.135, angle + margin), ...Array.from({length: 7}, (_, i) => polar(0.885, angle + margin + (sector - 2 * margin) * i / 6)), polar(0.135, angle + sector - margin)]
    const sites: Array<Point> = []
    for (let row = 1; row <= 4; row++) {
      for (let j = 0; j < row; j++) {
        const phase = lobe * 33.2 + row * 5.7 + j * 2.3 + seed
        sites.push(polar(0.22 + (row - 1) * 0.19 + 0.037 * Math.sin(phase), angle + sector * (j + 0.5 + 0.17 * Math.cos(phase)) / row))
      }
    }
    for (const [i, site] of sites.entries()) {
      const [x, z] = site
      let cell: FloorPolygon = bounds
      for (const other of sites) {
        if (!(other !== site)) {
          continue
        }
        const [dx, dz] = [other[0] - x, other[1] - z]
        cell = clipPolygon(cell, [dx, dz], dx * (x + dx / 2) + dz * (z + dz / 2))
      }
      // In close-up Cinematic also rounds off the corners compressed by the neighboring arils.
      if (detail > 1) {
        cell = cell.flatMap(([px, pz], j): Array<Point> => {
          const [qx, qz] = cell[(j + 1) % cell.length]
          return [[0.85 * px + 0.15 * qx, 0.85 * pz + 0.15 * qz], [0.15 * px + 0.85 * qx, 0.15 * pz + 0.85 * qz]]
        })
      }
      const phase = (i + seed) * 23.8 + lobe * 8.3
      const height = 0.0056 + 0.0019 * Math.cos(phase)
      const juice = new Color(0x87_06_21)
      const red = juice.lerp(new Color(0xC8_1C_32), 0.48 + 0.46 * Math.sin(phase)).toArray()
      const point = ([px, pz]: Point, size: number, rise: number, pigment: ReadonlyArray<number>): LatticePoint => {
        const sx = x + (px - x) * size
        const sz = z + (pz - z) * size
        const r = Math.hypot(sx, sz)
        const [ax, ay, az] = fruitPoint(r, Math.atan2(sx, sz) + twist(r, seed), cutHeight)
        return {
          position: [ax, ay + rise, az],
          values: pigment,
        }
      }
      const crown = cell.map(corner => point(corner, 0.64, height * 0.82, red))
      const shoulder = cell.map(corner => point(corner, 0.95, height * 0.31, red))
      const root = cell.map(corner => point(corner, 0.91, -0.0007, garnet))
      parts.push(coloredLattice([crown, shoulder, root], point(site, 0, height, red)))
    }
  }
  return mergeParts(parts)
}

export class Pomegranate extends PlatedFood {
  readonly id: string
  readonly mass = 0.19
  readonly reach = 0.16
  readonly shapes: ReadonlyArray<CurioShape> = [{
    kind: 'cylinder',
    radius,
    height: 0.062,
    border: 0.023,
    position: [0, 0.031, 0],
  }]
  readonly title = 'Pomegranate half'

  constructor(readonly half: 0 | 1) {
    super('fruit', half ? [0.069, 0, -0.024] : [-0.066, 0, -0.041], {yaw: half ? 1.04 : -0.36})
    this.id = `pomegranate-half-${half + 1}`
  }

  createModel(detail = 1) {
    const skin = rind(detail, this.half)
    const leather = new MeshStandardNodeMaterial({roughness: 0.48})
    const p = positionGeometry
    const pores = mx_noise_float(p.mul(820)).mul(visibleDetail(p.fwidth().length(), 0.003))
    leather.colorNode = attribute<'vec3'>('color', 'vec3').mul(mx_noise_float(p.mul(85)).mul(0.13).add(pores.mul(0.065)).add(1))
    leather.normalNode = heightNormal(pores.mul(0.00015))
    return new CurioModel([
      {
        name: 'pomegranate-rind',
        geometry: this.half ? skin : mergeParts([skin, calyx(detail)]),
        material: leather,
      },
      {
        name: 'ruby-arils',
        geometry: arils(detail, this.half),
        material: new WetGlaze,
      },
    ])
  }
}

export class Fig extends PlatedFood {
  readonly id: string
  readonly mass = 0.067
  readonly reach = 0.105
  readonly shapes: ReadonlyArray<CurioShape>
  readonly title = 'Mission fig'
  private readonly lift: number

  constructor(readonly index: 0 | 1) {
    super('fruit', index ? [0.034, 0, 0.084] : [-0.046, 0, 0.067], {yaw: index ? -1.6 : 1.14})
    this.id = `mission-fig-${index + 1}`
    this.lift = index ? 0.91 : 1
    this.shapes = [{
      kind: 'cylinder',
      height: 0.064 * this.lift,
      radius: 0.037,
      border: 0.018,
      position: [0, 0.032 * this.lift, 0],
    }, {
      kind: 'capsule',
      length: 0.022 * this.lift,
      radius: 0.006,
      position: [0.007, 0.072 * this.lift, 0],
      rotation: [0, 0, -0.32],
    }]
  }

  createModel(detail = 1) {
    // From the dry cut end down the bent neck into a plump, fluted bulb. The purple bloom gives way to green at the stem.
    const plum = tint(this.index ? 0x61_2B_52 : 0x48_25_4E)
    const profile = [[0.0032, 0.089], [0.0043, 0.085], [0.0048, 0.079], [0.008, 0.073], [0.013, 0.061], [0.025, 0.052], [0.035, 0.04], [0.039, 0.026], [0.036, 0.013], [0.024, 0.0038], [0.015, 0]] as const
    const curve = new SplineCurve(profile.map(([r, h]) => new Vector2(r, h)))
    const {lift} = this
    const outline = curve.getPoints(20 * detail).map(({x: r, y: h}) => ring(44 * detail, a => {
      const rad = r * (1 + 0.021 * Math.cos(10 * a + h * 8) + 0.035 * Math.cos(3 * a - h * 14))
      return {
        position: [0.013 * (h / 0.089) ** 4 + rad * Math.sin(a), h * lift, rad * Math.cos(a)],
        values: plum,
      } satisfies LatticePoint
    }))
    const geometry = coloredLattice(outline, {
      position: [0.013, 0.089 * lift, 0],
      values: tint(0xCF_B4_7A),
    }, {
      position: [0, 0, 0],
      values: plum,
    })
    const material = new MeshStandardNodeMaterial({roughness: 0.47})
    const p = positionGeometry
    const grain = mx_noise_float(p.mul(vec3(440, 63, 440)))
    const a = atan(p.x.sub(p.y.div(0.089 * lift).pow(4).mul(0.013)), p.z)
    const veins = a.mul(10).add(p.y.mul(8)).cos().add(grain.mul(0.18)).smoothstep(0.9, 1.12).mul(visibleDetail(p.fwidth().length(), 0.008))
    const bloom = mx_noise_float(p.mul(106)).smoothstep(-0.3, 0.72)
    const skin = mix(attribute<'vec3'>('color', 'vec3'), color(0x99_98_55), p.y.div(lift).add(grain.mul(0.003)).smoothstep(0.056, 0.083))
    material.roughnessNode = bloom.mul(0.28).add(0.33)
    material.colorNode = mix(skin, color(0x95_6F_76), veins.mul(0.22)).add(bloom.mul(vec3(0.023, 0.015, 0.033)))
    material.normalNode = heightNormal(veins.mul(-0.00032).add(grain.mul(0.00012)))
    return new CurioModel([{
      name: 'fig-skin',
      geometry,
      material,
    }])
  }
}
