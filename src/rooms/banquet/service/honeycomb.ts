import type {FoodPiece} from './modeling.ts'

import {mergeParts} from '#src/lib/geometry.ts'

import {finish, leaf, mixFinish, point, ring, skin, spindle} from './modeling.ts'

const wax = finish(0xFF_DB_79, 0.41)
const honey = finish(0xFF_A5_1E, 0.14)
const amber = finish(0xAD_48_07, 0.22)
const cell = 0.017
const dx = cell * Math.sqrt(3) / 2
const dz = cell / 2
// Integer lattice coordinates let the nineteen wells meet exactly and each exposed edge find the next.
const corners = [[0, 2], [1, 1], [1, -1], [0, -2], [-1, -1], [-1, 1]] as const
const neighbors = [[0, 1], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1]] as const
const within = (q: number, r: number) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= 2
const top = (x: number, z: number) => 0.052 - 0.22 * z + 0.0025 * Math.sin(66 * x + 17 * z)
function comb(detail: number) {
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
      const rows = [[0.59, depth + 0.001, honey], [0.78, depth, mixFinish(honey, amber, full * 0.8)], [0.88, 0.002, honey], [0.94, 0, wax], [1, 0.0007, wax]] as const
      parts.push(skin(rows.map(([radius, drop, pigment]) => corners.map(([vx, vz]) => {
        const x = (cx + radius * vx) * dx
        const z = (cz + radius * vz) * dz
        return point(x, top(x, z) - drop, z, pigment)
      })), point(cx * dx, top(cx * dx, cz * dz) - depth - 0.0015, cz * dz, mixFinish(honey, amber, full * 0.74))))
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
  parts.push(skin([1, 0.93, 0.37, 0.06, 0].map((t, i) => edge.map(([x, z]) => point(x, (top(x, z) - 0.0007) * t, z, [wax, honey, amber, honey, amber][i]))), undefined, point(0, 0.002, 0, amber)))
  // Honey runs down the cut faces in pinched threads ending in heavy beads; the longest joins a little spill.
  for (const [i, angle] of [0.12, 0.96, 2.7, 4.9].entries()) {
    const nx = Math.sin(angle)
    const nz = Math.cos(angle)
    const [x, z] = edge.reduce((best, p) => (p[0] * nx + p[1] * nz > best[0] * nx + best[1] * nz ? p : best))
    const end = [0.001, 0.014, 0.008, 0.021][i]
    const profile = [[0.92, 0.009, -0.003], [0.78, 0.006, -0.001], [0.35, 0.0028, 0.001], [0.15, 0.0053, 0.002], [0.04, 0.0043, 0.002]] as const
    parts.push(skin(profile.map(([t, radius, out]) => ring(9 * detail, a => point(x + out * nx + radius * Math.sin(a), end + (top(x, z) - end) * t, z + out * nz + radius * Math.cos(a), honey))), point(x - 0.004 * nx, top(x, z), z - 0.004 * nz, honey), point(x + 0.002 * nx, end, z + 0.002 * nz, honey)))
    if (!i) {
      parts.push(spindle(6 * detail, 20 * detail, (t, a) => {
        const radius = Math.sin(Math.PI * t) * (1 + 0.14 * Math.sin(3 * a + 1) + 0.09 * Math.cos(5 * a))
        return point(x + 0.031 * radius * Math.sin(a), 0.0026 * (1 + Math.cos(Math.PI * t)), z + 0.004 + 0.018 * radius * Math.cos(a), mixFinish(amber, honey, 1 - t))
      }))
    }
  }
  return mergeParts(parts)
}
const gold = finish(0xF5_C1_47, 0.49)
const russet = finish(0xC0_6C_31, 0.59)
const green = finish(0xC5_C5_47, 0.49)
const bark = finish(0x64_42_26, 0.72)
export default function honeycombAndPears(detail: number): Array<FoodPiece> {
  // Rest the smaller pear on its hip, with its stalk clear of both the china and the standing pear.
  const reclining = pear(detail, 0.9, false).scale(0.94, 0.9, 0.94).rotateZ(-1.42)
  reclining.computeBoundingBox()
  reclining.translate(0, -reclining.boundingBox!.min.y, 0)
  return [{
    name: 'cut-honeycomb',
    parts: [{geometry: comb(detail)}],
    position: [-0.066, 0, 0.009],
    turn: -0.25,
  }, {
    name: 'golden-pear',
    parts: [{geometry: pear(detail, 0.45, true)}],
    position: [0.046, 0, -0.056],
    turn: -0.7,
  }, {
    name: 'blushed-pear',
    parts: [{geometry: reclining}],
    position: [0.047, 0, 0.026],
    turn: -0.94,
  }]
}

/** A Bartlett’s round hip, narrow tilted shoulder and stalk socket. */
function pear(detail: number, blush: number, leafy: boolean) {
  const profile = [[0.012, 0.12], [0.016, 0.124], [0.02, 0.119], [0.021, 0.104], [0.025, 0.086], [0.034, 0.07], [0.044, 0.058], [0.047, 0.043], [0.046, 0.029], [0.038, 0.012], [0.025, 0.002], [0.016, 0]] as const
  const rows = profile.map(([reach, y]) => ring(20 * detail, a => {
    const t = y / 0.124
    const r = reach * (1 + 0.027 * Math.sin(5 * a + t) + 0.017 * Math.cos(3 * a - 2 * t))
    const cheek = Math.max(0, Math.cos(a + 0.8) * (1 - (2 * t - 0.9) ** 2))
    const pigment = mixFinish(mixFinish(gold, green, t ** 3 * 0.76), russet, cheek ** 2 * blush)
    return point(0.014 * t ** 2 + r * Math.sin(a), y, r * Math.cos(a), pigment)
  }))
  const body = skin(rows, point(0.014, 0.116, 0, green), point(0, 0.0025, 0, russet))
  const stem = skin([1, 0.75, 0.38, 0].map(t => ring(7 * detail, a => point(0.015 - 0.013 * t ** 1.6 + (0.0031 - 0.0008 * t) * Math.sin(a), 0.115 + 0.035 * t, 0.003 * t + 0.003 * Math.cos(a), bark))), point(0.002, 0.151, 0.003, russet))
  return mergeParts([body, stem, ...leafy ? [leaf(0.039, 0.011, 0.006, detail).rotateY(2.5).rotateX(-0.45).translate(0.009, 0.136, 0)] : []])
}
