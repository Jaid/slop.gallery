import {afterAll, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import AntiphonGeometry from '../../src/sculptures/antiphon/AntiphonGeometry.ts'
import {createSculpture} from '../../src/sculptures/index.ts'

const entry = createSculpture('antiphon')
const stone = new AntiphonGeometry
const material = new MeshBasicMaterial
const model = new Mesh(stone, material)
afterAll(() => {
  stone.dispose()
  material.dispose()
})
test('Antiphon stands on its heel without tipping and its collision leaves the loop and both bells open', async () => {
  await RAPIER.init()
  const world = new RAPIER.World({
    x: 0,
    y: -9.81,
    z: 0,
  })
  try {
    world.createCollider(RAPIER.ColliderDesc.cuboid(1.6, 0.15, 1.6).setTranslation(0, -0.15, 0))
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic())
    for (const {points, share} of stone.hulls) {
      world.createCollider(RAPIER.ColliderDesc.convexHull(points)!.setMass(entry.mass * share), body)
    }
    for (let i = 0; i < 240; i++) {
      world.step()
    }
    expect(body.mass()).toBeCloseTo(entry.mass, 1)
    const {x, y, z} = body.translation()
    expect(Math.hypot(x, y, z)).toBeLessThan(0.005)
    expect(Math.abs(body.rotation().w)).toBeCloseTo(1, 5)
    const probe = (origin: Vector3, direction: Vector3) => {
      direction.normalize()
      const ray = new Raycaster(origin, direction, 0, 3)
      const stoneHit = ray.intersectObject(model).at(0)
      const hit = world.castRay(new RAPIER.Ray(origin, direction), 3, true)
      if (!stoneHit) {
        expect(hit).toBeNull()
        return
      }
      expect(Math.abs(hit!.timeOfImpact - stoneHit.distance)).toBeLessThan(0.06)
      return stoneHit.distance
    }
    expect(probe(new Vector3(0, 1, 1), new Vector3(0, 0, -1))).toBeUndefined()
    expect(probe(new Vector3(0.71, 1, 1), new Vector3(0, 0, -1))).toBeLessThan(1)
    // Inward from the mouth of each bell, not just to the outside of its rim.
    expect(probe(new Vector3(-0.91, 2.65, 0.67), new Vector3(0.5, -0.22, -0.25))).toBeGreaterThan(0.9)
    expect(probe(new Vector3(0.51, 3.48, 0.19), new Vector3(0.01, -0.35, -0.28))).toBeGreaterThan(0.9)
  } finally {
    world.free()
  }
})
