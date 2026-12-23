import type {BufferGeometry} from 'three/webgpu'

import {Vector3} from 'three/webgpu'

const a = new Vector3
const b = new Vector3
const c = new Vector3
const normal = new Vector3

/**
 * Keeps the smooth normals of a part made of separate triangles from pointing into its own faces, as they do where it folds back on itself, like the lip of a shell: any that leans further from its face than `least`, the least cosine between them, turns just far enough toward it. Everywhere else the part stays as smooth as it was.
 */
export default function leanNormals(part: BufferGeometry, least = 0.12) {
  const positions = part.getAttribute('position')
  const normals = part.getAttribute('normal')
  for (let first = 0; first < positions.count; first += 3) {
    a.fromBufferAttribute(positions, first)
    b.fromBufferAttribute(positions, first + 1).sub(a)
    c.fromBufferAttribute(positions, first + 2).sub(a)
    const face = b.cross(c).normalize()
    for (let corner = first; corner < first + 3; corner++) {
      normal.fromBufferAttribute(normals, corner)
      const facing = normal.dot(face)
      if (!(facing < least)) {
        continue
      }
      normal.addScaledVector(face, -facing).normalize().multiplyScalar(Math.sqrt(1 - least * least)).addScaledVector(face, least)
      normals.setXYZ(corner, normal.x, normal.y, normal.z)
    }
  }
  return part
}
