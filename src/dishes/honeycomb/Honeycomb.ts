import type {LatticePoint} from '#src/lib/gallery/curios/lattice.ts'
import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'
import type {Vec3} from 'math'

import {lerp, vec3} from 'math'

import {ring} from '#src/lib/gallery/curios/lattice.ts'
import disc from '#src/lib/gallery/pickups/disc.ts'
import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {glazedSurface} from '#src/lib/materials/glazedSurface.ts'

import Dish from '../base/Dish.ts'
import {coloredLattice, linearColor} from '../lib/pigment.ts'

const wax = linearColor(0xFF_DB_79)
const honey = linearColor(0xFF_A5_1E)
const amber = linearColor(0xAD_48_07)
const blend = (from: Vec3, to: Vec3, share: number): Vec3 => vec3.lerp(vec3.create(), from, to, share)
const point = (x: number, y: number, z: number, pigment: Vec3): LatticePoint => ({
  position: [x, y, z],
  values: pigment,
})
const cell = 0.017
const dx = cell * Math.sqrt(3) / 2
const dz = cell / 2
// Integer lattice coordinates let the nineteen wells meet exactly and each exposed edge find the next.
const corners = [[0, 2], [1, 1], [1, -1], [0, -2], [-1, -1], [-1, 1]] as const
const neighbors = [[0, 1], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1]] as const
const within = (q: number, r: number) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= 2
const top = (x: number, z: number) => 0.052 - 0.22 * z + 0.0025 * Math.sin(66 * x + 17 * z)
export default class Honeycomb extends Dish {
  readonly id = 'honeycomb'
  readonly mass = 0.28
  readonly reach = 0.2
  readonly scales = [0.9, 1.4, 1.9] as const
  // the comb, and the little spill beside it
  readonly shapes: ReadonlyArray<PickupShape> = [...disc(0.07, 0.055, 0.004), ...disc(0.019, 0.005, 0.00125, 0.027, 0.074)]
  readonly title = 'Cut honeycomb'

  createModel(detail = 1) {
    const parts = []
    const rim = new Map<string, [number, number]>
    for (let r = -2; r <= 2; r++) {
      for (let q = -2; q <= 2; q++) {
        if (!within(q, r)) {
          continue
        }
        const [cx, cz] = [2 * q + r, 3 * r]
        // Some wax cells are brimming, others open down to dark amber. Their thin shared lips catch the light.
        const full = 0.5 + 0.5 * Math.cos(7.5 * q + 2.8 * r + 0.2)
        const depth = 0.005 + 0.018 * full
        const rows = [[0.59, depth + 0.001, honey], [0.78, depth, blend(honey, amber, full * 0.8)], [0.88, 0.002, honey], [0.94, 0, wax], [1, 0.0007, wax]] as const
        parts.push(coloredLattice(rows.map(([radius, drop, pigment]) => corners.map(([vx, vz]) => {
          const x = (cx + radius * vx) * dx
          const z = (cz + radius * vz) * dz
          return point(x, top(x, z) - drop, z, pigment)
        })), point(cx * dx, top(cx * dx, cz * dz) - depth - 0.0015, cz * dz, blend(honey, amber, full * 0.74))))
        for (const [i, [nq, nr]] of neighbors.entries()) {
          if (within(q + nq, r + nr)) {
            continue
          }
          const [vx, vz] = corners[i]
          const [ex, ez] = corners[(i + 1) % 6]
          rim.set(`${cx + vx}:${cz + vz}`, [cx + ex, cz + ez])
        }
      }
    }
    const edge: Array<[number, number]> = []
    let next = rim.values().next().value!
    for (let i = 0; i < rim.size; i++) {
      edge.push([next[0] * dx, next[1] * dz])
      next = rim.get(next.join(':'))!
    }
    // Just the outside cut, not six buried walls per cell.
    parts.push(coloredLattice([1, 0.93, 0.37, 0.06, 0].map((t, i) => edge.map(([x, z]) => point(x, (top(x, z) - 0.0007) * t, z, [wax, honey, amber, honey, amber][i]))), undefined, point(0, 0.002, 0, amber)))
    // Honey runs down the cut faces in pinched threads ending in heavy beads; the longest joins a little spill.
    for (const [i, angle] of [0.12, 0.96, 2.7, 4.9].entries()) {
      const nx = Math.sin(angle)
      const nz = Math.cos(angle)
      const [x, z] = edge.reduce((best, p) => (p[0] * nx + p[1] * nz > best[0] * nx + best[1] * nz ? p : best))
      const end = [0.001, 0.014, 0.008, 0.021][i]
      const profile = [[0.92, 0.009, -0.003], [0.78, 0.006, -0.001], [0.35, 0.0028, 0.001], [0.15, 0.0053, 0.002], [0.04, 0.0043, 0.002]] as const
      parts.push(coloredLattice(profile.map(([t, radius, out]) => ring(9 * detail, a => point(x + out * nx + radius * Math.sin(a), lerp(end, top(x, z), t), z + out * nz + radius * Math.cos(a), honey))), point(x - 0.004 * nx, top(x, z), z - 0.004 * nz, honey), point(x + 0.002 * nx, end, z + 0.002 * nz, honey)))
      if (i) {
        continue
      }
      const spill = (t: number, a: number) => {
        const radius = Math.sin(Math.PI * t) * (1 + 0.14 * Math.sin(3 * a + 1) + 0.09 * Math.cos(5 * a))
        return point(x + 0.031 * radius * Math.sin(a), 0.0026 * (1 + Math.cos(Math.PI * t)), z + 0.004 + 0.018 * radius * Math.cos(a), blend(amber, honey, 1 - t))
      }
      const steps = 6 * detail
      parts.push(coloredLattice(Array.from({length: steps - 1}, (_, row) => ring(20 * detail, a => spill((row + 1) / steps, a))), spill(0, 0), spill(1, 0)))
    }
    return new PickupModel([{
      name: 'cut-honeycomb',
      geometry: mergeParts(parts),
      material: glazedSurface(0.19, true),
    }])
  }
}
