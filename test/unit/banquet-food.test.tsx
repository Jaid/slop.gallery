import {describe, expect, test} from 'bun:test'

import {Euler, Quaternion, Vector3} from 'three/webgpu'

import Curio from '../../src/components/Curio/index.tsx'
import PlankTable from '../../src/components/PlankTable/index.tsx'
import {banquet, banquetPlates, banquetTable, servingPlate} from '../../src/lib/gallery/banquet.ts'
import {pumpkin} from '../../src/lib/gallery/curios/index.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import BanquetSpread from '../../src/rooms/banquet/components/BanquetSpread/index.tsx'
import {banquetFood} from '../../src/rooms/banquet/food/index.ts'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const servings = [{
  plate: 'pumpkin' as const,
  food: pumpkin,
}, ...banquetFood.map(food => ({
  plate: food.plate,
  food,
}))]
describe('the Banquet spread', () => {
  test('has five separate plates within the tabletop, each with its own serving', () => {
    const centers = Object.values(banquetPlates)
    expect(centers).toHaveLength(5)
    for (const [i, [x, z]] of centers.entries()) {
      expect(Math.abs(x) + servingPlate.radius).toBeLessThan(banquetTable.width / 2)
      expect(Math.abs(z) + servingPlate.radius).toBeLessThan(banquetTable.length / 2)
      for (const [ox, oz] of centers.slice(i + 1)) {
        expect(Math.hypot(x - ox, z - oz)).toBeGreaterThan(2 * servingPlate.radius)
      }
    }
    expect(Object.fromEntries(Object.keys(banquetPlates).map(id => [id, servings.filter(({plate}) => plate === id).map(({food}) => food.id)]))).toEqual({
      pumpkin: ['pumpkin'],
      cake: ['cherry-cake'],
      sausages: ['grilled-sausage-1', 'grilled-sausage-2', 'mustard-crock'],
      pastries: ['croissant', 'brioche'],
      watermelon: ['watermelon-wedge-1', 'watermelon-wedge-2'],
    })
  })
  for (const [preset, {curveDetail}] of Object.entries(graphicsProfiles)) {
    test(`in ${preset}, each complete piece fits its plate and its triangle budget`, () => {
      const limit = preset === 'cinematic' ? 8192 : 2048
      for (const {plate, food} of servings) {
        const model = food.createModel(curveDetail)
        try {
          const count = model.parts.reduce((n, {geometry}) => n + triangleCount(geometry), 0)
          expect(count, food.id).toBeGreaterThan(0)
          expect(count, food.id).toBeLessThanOrEqual(limit)
          // All the food, garnish included, projects into the flat well; its lowest point is just free of the china at spawn, including the slice lying on its face.
          const [px, pz] = banquetPlates[plate]
          const rotation = new Euler(...food.rotation)
          const offset = new Vector3(food.position[0] - banquet.center[0] - px, food.position[1] - banquetTable.height - servingPlate.bed, food.position[2] - banquet.center[1] - pz)
          const point = new Vector3
          let reach = 0
          let lowest = Infinity
          for (const {geometry} of model.parts) {
            const positions = geometry.getAttribute('position')
            for (let i = 0; i < positions.count; i++) {
              point.fromBufferAttribute(positions, i).applyEuler(rotation).add(offset)
              reach = Math.max(reach, Math.hypot(point.x, point.z))
              lowest = Math.min(lowest, point.y)
            }
          }
          expect(reach, food.id).toBeLessThanOrEqual(servingPlate.well)
          expect(lowest, food.id).toBeGreaterThanOrEqual(0)
          expect(lowest, food.id).toBeLessThan(0.004)
        } finally {
          model.dispose()
        }
      }
    })
  }
  test('the mounted pickups settle on the actual plates without tipping, drifting or falling through to the wood', async () => {
    await using mounted = await mountPhysics(<>
      <group position={[banquet.center[0], 0, banquet.center[1]]}><PlankTable
        colors={{
          heartwood: [0, 0],
          latewood: 0,
        }} name='banquet-table' roughness={0.4} seed={2117} table={banquetTable}
      /></group>
      <BanquetSpread />
      <Curio curio={pumpkin} />
    </>)
    const {rigidBodyStates, world} = mounted.physics
    const bodies = rigidBodyStates.values().toArray()
    const china = bodies.find(({object}) => object.name === 'banquet-china')!
    expect(china.rigidBody.numColliders()).toBe(5)
    for (let i = 0; i < 240; i++) {
      mounted.physics.step(1 / 60)
    }
    for (const {food} of servings) {
      const matches = bodies.filter(({object}) => object.getObjectByName(food.propId))
      expect(matches, food.id).toHaveLength(1)
      const body = matches[0].rigidBody
      const contacts = new Set<number>
      for (let i = 0; i < body.numColliders(); i++) {
        const collider = body.collider(i)
        world.contactPairsWith(collider, other => {
          if (collider.contactCollider(other, 0.001)) {
            contacts.add(other.parent()!.handle)
          }
        })
      }
      // Held by the plate, not by the tabletop or a neighboring piece of food.
      expect([...contacts], food.id).toEqual([china.rigidBody.handle])
      expect(body.isDynamic()).toBe(true)
      expect(body.isSleeping(), food.id).toBe(true)
      const {x, y, z} = body.translation()
      expect(Math.hypot(x - food.position[0], z - food.position[2]), food.id).toBeLessThan(0.008)
      expect(Math.abs(y - food.position[1]), food.id).toBeLessThan(0.005)
      const {w, x: qx, y: qy, z: qz} = body.rotation()
      const rotation = new Quaternion(qx, qy, qz, w)
      const initial = new Quaternion
      initial.setFromEuler(new Euler(...food.rotation))
      expect(rotation.angleTo(initial), food.id).toBeLessThan(0.05)
    }
  })
})
