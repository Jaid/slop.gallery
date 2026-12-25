import {lerp} from 'math'

/** whether an edge of the first face runs through the second one */
const pierces = (points: Float32Array, corners: ArrayLike<number>, face: number, others: Float32Array, otherCorners: ArrayLike<number>, other: number) => {
  const a = otherCorners[other * 3] * 3
  const b = otherCorners[other * 3 + 1] * 3
  const c = otherCorners[other * 3 + 2] * 3
  const ax = others[a]
  const ay = others[a + 1]
  const az = others[a + 2]
  const ux = others[b] - ax
  const uy = others[b + 1] - ay
  const uz = others[b + 2] - az
  const vx = others[c] - ax
  const vy = others[c + 1] - ay
  const vz = others[c + 2] - az
  const nx = uy * vz - uz * vy
  const ny = uz * vx - ux * vz
  const nz = ux * vy - uy * vx
  const last = corners[face * 3 + 2] * 3
  let x = points[last] - ax
  let y = points[last + 1] - ay
  let z = points[last + 2] - az
  let height = x * nx + y * ny + z * nz
  for (let k = 0; k < 3; k++) {
    const next = corners[face * 3 + k] * 3
    const toX = points[next] - ax
    const toY = points[next + 1] - ay
    const toZ = points[next + 2] - az
    const toHeight = toX * nx + toY * ny + toZ * nz
    if (height > 0 !== toHeight > 0) {
      const t = height / (height - toHeight)
      const px = lerp(x, toX, t)
      const py = lerp(y, toY, t)
      const pz = lerp(z, toZ, t)
      // where the edge meets the other face’s plane, in barycentric coordinates times the squared normal
      const r = (py * vz - pz * vy) * nx + (pz * vx - px * vz) * ny + (px * vy - py * vx) * nz
      const s = (uy * pz - uz * py) * nx + (uz * px - ux * pz) * ny + (ux * py - uy * px) * nz
      if (r >= 0 && s >= 0 && r + s <= nx * nx + ny * ny + nz * nz) {
        return true
      }
    }
    x = toX
    y = toY
    z = toZ
    height = toHeight
  }
  return false
}

/** Whether two faces cut through each other. Each is given by its number in the index of the points’ coordinates. */
export default function facesCross(points: Float32Array, corners: ArrayLike<number>, face: number, others: Float32Array, otherCorners: ArrayLike<number>, other: number) {
  return pierces(points, corners, face, others, otherCorners, other) || pierces(others, otherCorners, other, points, corners, face)
}
