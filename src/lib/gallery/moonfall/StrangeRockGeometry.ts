import type {RockForm} from './stoneclay/cast.ts'

import {BufferAttribute, BufferGeometry} from 'three/webgpu'

/** The Salon’s stone reads the local positions. Keep the socket’s attribute layout for pipeline reuse, with a planar projection for its uv. */
export default function strangeRockGeometry({positions, normals, indices, size: [width, , depth]}: RockForm) {
  const geometry = new BufferGeometry
  const position = new BufferAttribute(positions, 3)
  const uv = new BufferAttribute(new Float32Array(position.count * 2), 2)
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / width + 0.5, position.getZ(i) / depth + 0.5)
  }
  geometry.setAttribute('position', position)
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('uv', uv)
  geometry.setIndex(new BufferAttribute(indices, 1))
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}
