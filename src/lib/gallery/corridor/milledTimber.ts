import type {Vector2, Vector3} from 'three/webgpu'

import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

/** A section through a timber bending in its xy plane. The normal points across the cut in that plane and z across its breadth. */
type Section = {
  bevel: number
  center: Vector3
  halfBreadth: number
  halfDepth: number
  normal: Vector2
}

/** Mill one closed, eight-sided timber. Each arris is a face of its own to catch the light; along that face both the shading normal and the grain follow the curve continuously. */
export default function milledTimber(sections: ReadonlyArray<Section>, seed: number) {
  const positions: Array<number> = []
  const fibers: Array<number> = []
  const indices: Array<number> = []
  let along = 0
  const rings = sections.map(({center, normal, halfDepth: h, halfBreadth: b, bevel: c}, i) => {
    if (i) {
      along += center.distanceTo(sections[i - 1].center)
    }
    return [[h - c, -b], [h, c - b], [h, b - c], [h - c, b], [c - h, b], [-h, b - c], [-h, c - b], [c - h, -b]].map(([u, v]) => ({
      point: [center.x + normal.x * u, center.y + normal.y * u, center.z + v],
      grain: [along, u + v * 0.65, seed],
    }))
  })
  const vertex = ({point, grain}: typeof rings[number][number]) => {
    positions.push(...point)
    fibers.push(...grain)
    return positions.length / 3 - 1
  }
  for (let edge = 0; edge < 8; edge++) {
    for (const [i, ring] of rings.entries()) {
      const a = vertex(ring[edge])
      const b = vertex(ring[(edge + 1) % 8])
      if (i) {
        indices.push(a - 2, b - 2, a, b - 2, b, a)
      }
    }
  }
  for (const cap of [rings[0].toReversed(), rings.at(-1)!]) {
    const corners = cap.map(vertex)
    for (let i = 1; i < 7; i++) {
      indices.push(corners[0], corners[i], corners[i + 1])
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('woodGrain', new Float32BufferAttribute(fibers, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
