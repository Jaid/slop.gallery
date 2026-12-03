import {BufferGeometry, Float32BufferAttribute, Vector3} from 'three/webgpu'

import {ornament} from '../lib/frameGeometry.ts'

export const nominalRadius = 0.015
const turn = Math.PI * 2
/** An oval branch with a slight taper, a bow, waves in the bark and two swells around old knots. */
export function branchPoint(length: number, radius: number, seed: number, t: number, angle: number, target: Vector3) {
  const x = t * length
  const around = angle + seed + x * 1.4
  const knot = (at: number, direction: number) => Math.exp(-(((t - at) * length / 0.069) ** 2)) * (0.5 + 0.5 * Math.cos(around - direction)) ** 4
  const r = radius * (1 - 0.23 * (t + 0.5)) * (1 + 0.11 * Math.sin(around * 2) + 0.065 * Math.cos(around * 5 + x * 14)
    + 0.045 * Math.sin(around * 3 - x * 31) + 0.23 * (knot(-0.25, 1.4) + knot(0.18, 3.8)))
  const scale = radius / nominalRadius
  const bow = (Math.cos(t * Math.PI) * 0.0065 + Math.sin(x * 7.5 + seed) * 0.0038) * scale
  const twist = (0.0025 * Math.cos(angle) + 0.0045 * Math.sin(angle) + 0.0013 * Math.sin(angle * 5 + seed)) * (2 * t) ** 7 * scale
  return target.set(x + twist, bow + Math.cos(angle) * r, Math.sin(x * 8 + seed) * 0.0023 * scale + Math.sin(angle) * r * 0.84)
}
/** A branch along x, with independent end grain. Sample the same surface at both resolutions, including the normals across the bark’s UV seam. */
export function cutBranch(length: number, radius: number, seed: number, detail: number) {
  const sides = 12 * detail
  // Four long members’ worth of 72 × 12 quads and three 12 × 12 offshoots leave room for their caps, nails and the panel.
  const steps = Math.min(72, Math.max(12, Math.ceil(length / 0.045))) * detail
  const position: Array<number> = []
  const normal: Array<number> = []
  const uv: Array<number> = []
  const index: Array<number> = []
  const point = new Vector3
  const along = new Vector3
  const across = new Vector3
  const sample = new Vector3
  for (let row = 0; row <= steps; row++) {
    const t = row / steps - 0.5
    for (let column = 0; column <= sides; column++) {
      const angle = column / sides * turn
      position.push(...branchPoint(length, radius, seed, t, angle, point))
      branchPoint(length, radius, seed, t + 0.0001, angle, along).sub(branchPoint(length, radius, seed, t - 0.0001, angle, sample))
      branchPoint(length, radius, seed, t, angle + 0.001, across).sub(branchPoint(length, radius, seed, t, angle - 0.001, sample))
      normal.push(...across.cross(along).normalize())
      uv.push(column / sides, t * length + seed)
      if (row === steps || column === sides) {
        continue
      }
      const a = row * (sides + 1) + column
      const b = a + sides + 1
      index.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  const shell = new BufferGeometry
  shell.setAttribute('position', new Float32BufferAttribute(position, 3))
  shell.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  shell.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  shell.setIndex(index)
  const capPosition: Array<number> = []
  const capUv: Array<number> = []
  for (const end of [-1, 1]) {
    const t = end / 2
    const y = Math.sin(t * length * 7.5 + seed) * 0.0038 * radius / nominalRadius
    const z = Math.sin(t * length * 8 + seed) * 0.0023 * radius / nominalRadius
    for (let column = 0; column < sides; column++) {
      capPosition.push(t * length, y, z)
      capUv.push(0, 0)
      for (const step of [column, column + 1]) {
        branchPoint(length, radius, seed, t, end * step / sides * turn, point)
        capPosition.push(...point)
        capUv.push(point.y - y, point.z - z)
      }
    }
  }
  const caps = new BufferGeometry
  caps.setAttribute('position', new Float32BufferAttribute(capPosition, 3))
  caps.setAttribute('uv', new Float32BufferAttribute(capUv, 2))
  return [ornament(shell, {ownUv: true}), ornament(caps, {ownUv: true})] as const
}

