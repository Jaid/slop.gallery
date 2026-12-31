import {expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {knotLightDiffuserSize, knotLightDiffuserY, knotLightHousingSize, knotLightHousingY} from 'knot-materials/KnotLightPanels.ts'
import {MeshBVH} from 'three-mesh-bvh'
import {Ray, Vector3} from 'three/webgpu'

import {wallFace} from '../../src/lib/gallery/architectureDimensions.ts'
import {banquet, banquetCeilingUnderside, banquetLedSlots} from '../../src/lib/gallery/banquet.ts'
import plaster from '../../src/rooms/banquet/components/BanquetCeiling/plaster.ts'
import {collapsedTriangles} from './fixtures/geometry.ts'

const up = new Vector3(0, 1, 0)
const [halfX, halfZ] = banquet.size.map(length => length / 2 - wallFace)
test('the ceiling of the Banquet stops what is thrown at it where it shows, meets the housings of its panes and leaves their diffusers open', async () => {
  await RAPIER.init()
  const world = new RAPIER.World(new Vector3)
  const {geometry, collision} = plaster()
  try {
    expect(collapsedTriangles(geometry)).toBe(0)
    const bvh = new MeshBVH(geometry)
    world.createCollider(RAPIER.ColliderDesc.trimesh(...collision))
    world.step()
    const underside = (x: number, z: number) => {
      const origin = new Vector3(x, 0, z)
      const y = bvh.raycastFirst(new Ray(origin, up))?.distance ?? Infinity
      expect(y).toBeLessThanOrEqual(banquetCeilingUnderside + 1e-5)
      expect(world.castRay(new RAPIER.Ray(origin, up), banquet.height, true)?.timeOfImpact).toBeCloseTo(y, 4)
      return y
    }
    // Sample across the steps, not exactly on a vertical riser where the single- and double-precision rays can fall either side.
    for (let x = -halfX + 0.0146; x < halfX; x += 0.173) {
      for (let z = -halfZ + 0.0134; z < halfZ; z += 0.23) {
        underside(x, z)
      }
    }
    for (const {position: [x, y, z]} of banquetLedSlots) {
      const cx = x - banquet.center[0]
      const cz = z - banquet.center[1]
      const top = y + knotLightHousingY + knotLightHousingSize[1] / 2
      for (const dx of [-1, 0, 1]) {
        for (const dz of [-1, 0, 1]) {
          const back = underside(cx + dx * knotLightDiffuserSize[0] / 2, cz + dz * knotLightDiffuserSize[2] / 2)
          expect(back).toBeLessThan(top)
          expect(back).toBeCloseTo(banquetCeilingUnderside, 4)
        }
      }
      // A straight throw from the table strikes the diffuser, not its surround, its case or the slab.
      const pane = world.createCollider(RAPIER.ColliderDesc.cuboid(knotLightDiffuserSize[0] / 2, knotLightDiffuserSize[1] / 2, knotLightDiffuserSize[2] / 2).setTranslation(cx, y + knotLightDiffuserY, cz))
      world.createCollider(RAPIER.ColliderDesc.cuboid(knotLightHousingSize[0] / 2, knotLightHousingSize[1] / 2, knotLightHousingSize[2] / 2).setTranslation(cx, y + knotLightHousingY, cz))
      world.step()
      const hit = world.castShape(new Vector3(cx, 1, cz), new RAPIER.Quaternion(0, 0, 0, 1), up, new RAPIER.Ball(0.13), 0, banquet.height, true)
      expect(hit?.collider.handle).toBe(pane.handle)
    }
  } finally {
    world.free()
    geometry.dispose()
  }
})
