import {expect, test} from 'bun:test'

import {MeshBVH} from 'three-mesh-bvh'
import {Matrix4} from 'three/webgpu'

import SoundingsGeometry from '../../src/sculptures/soundings/SoundingsGeometry.ts'
import TideLedgerGeometry from '../../src/sculptures/tide-ledger/TideLedgerGeometry.ts'

for (const Geometry of [SoundingsGeometry, TideLedgerGeometry]) {
  test(`${Geometry.name} has no intersecting nonadjacent faces`, () => {
    const shell = new Geometry
    try {
      const bvh = new MeshBVH(shell, {indirect: true})
      const indices = shell.index!.array
      expect(bvh.bvhcast(bvh, new Matrix4, {intersectsTriangles(a, b, i, j) {
        if (j <= i) {
          return false
        }
        // Adjoining faces touch by construction. Check the faces on opposite sides of a fold or chamber instead.
        for (let x = 0; x < 3; x++) {
          for (let y = 0; y < 3; y++) {
            if (indices[3 * i + x] === indices[3 * j + y]) {
              return false
            }
          }
        }
        return a.intersectsTriangle(b)
      }})).toBe(false)
    } finally {
      shell.dispose()
    }
  })
}
