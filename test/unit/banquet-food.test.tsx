import {describe, expect, test} from 'bun:test'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import {Mesh, Quaternion, Vector3} from 'three/webgpu'

import Curio from '../../src/components/Curio/index.tsx'
import {banquet, banquetPlate, banquetSettings, banquetTable, onBanquetPlate} from '../../src/lib/gallery/banquet.ts'
import {curios} from '../../src/lib/gallery/curios/index.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import BanquetPlates from '../../src/rooms/banquet/components/BanquetPlates/index.tsx'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const food = curios.filter(piece => piece.room === 'banquet')
describe('the five Banquet settings', () => {
  test('each plate has its own course and fits wholly on the farmhouse table', () => {
    expect(Object.fromEntries(Object.keys(banquetSettings).map(course => [course, food.filter(piece => piece.course === course).map(piece => piece.id)]))).toEqual({
      pumpkin: ['pumpkin'],
      lobster: ['boiled-lobster'],
      bread: ['sourdough', 'sourdough-slice-1', 'sourdough-slice-2'],
      pancakes: ['pancakes'],
      fruit: ['pomegranate-half-1', 'pomegranate-half-2', 'mission-fig-1', 'mission-fig-2'],
    })
    for (const setting of Object.values(banquetSettings)) {
      expect(Math.abs(setting.x) + banquetPlate.radius).toBeLessThan(banquetTable.width / 2)
      expect(Math.abs(setting.z) + banquetPlate.radius).toBeLessThan(banquetTable.length / 2)
      for (const other of Object.values(banquetSettings)) {
        if (other !== setting) {
          expect(Math.hypot(setting.x - other.x, setting.z - other.z)).toBeGreaterThan(2 * banquetPlate.radius)
        }
      }
    }
  })
  for (const piece of food) {
    test(`the entire ${piece.id} fits its triangle budget in every graphics mode`, () => {
      for (const [mode, profile] of Object.entries(graphicsProfiles)) {
        const model = piece.createModel(profile.curveDetail)
        try {
          for (const {geometry} of model.parts) {
            for (const attribute of Object.values(geometry.attributes)) {
              expect(attribute.array.every(Number.isFinite)).toBe(true)
            }
            expect(geometry.index!.array.every(i => i < geometry.attributes.position.count)).toBe(true)
          }
          const count = model.parts.reduce((n, {geometry}) => n + triangleCount(geometry), 0)
          expect(count).toBeGreaterThan(0)
          expect(count).toBeLessThanOrEqual(mode === 'cinematic' ? 8192 : 2048)
        } finally {
          model.dispose()
        }
      }
    })
  }
  test('the servings settle on the actual porcelain wells, with the pumpkin upright and the slices still leaning', async () => {
    await using mounted = await mountPhysics(<>
      <group position={[banquet.center[0], 0, banquet.center[1]]}>
        <RigidBody colliders={false} type='fixed'>
          <CuboidCollider args={[banquetTable.width / 2, banquetTable.top / 2, banquetTable.length / 2]} position={[0, banquetTable.height - banquetTable.top / 2, 0]} />
        </RigidBody>
        <BanquetPlates />
      </group>
      {food.map(piece => <Curio key={piece.id} curio={piece} />)}
    </>)
    const {rigidBodyStates, world, rapier} = mounted.physics
    const bodies = rigidBodyStates.values().toArray()
    const plates = bodies.find(({object}) => object.getObjectByName('banquet-plate-pumpkin'))!
    const meshes = plates.object.children.filter(child => child instanceof Mesh)
    expect(meshes).toHaveLength(5)
    expect(meshes.every(mesh => mesh.geometry === meshes[0].geometry)).toBe(true)
    for (let frame = 0; frame < 300; frame++) {
      mounted.physics.step(1 / 60)
    }
    for (const piece of food) {
      const {rigidBody, object} = bodies.find(state => state.object.getObjectByName(piece.propId))!
      expect(rigidBody.isDynamic()).toBe(true)
      expect(rigidBody.isSleeping()).toBe(true)
      const [x, surfaceY, z] = onBanquetPlate(piece.course)
      const hit = world.castRay(new rapier.Ray({
        x,
        y: 1,
        z,
      }, {
        x: 0,
        y: -1,
        z: 0,
      }), 1, true, undefined, undefined, undefined, undefined, collider => collider.parent()?.handle === plates.rigidBody.handle)
      expect(1 - hit!.timeOfImpact).toBeCloseTo(surfaceY, 5)
      const center = rigidBody.translation()
      const rotation = new Quaternion
      rotation.copy(rigidBody.rotation())
      let lowest = Infinity
      let farthest = 0
      object.traverse(child => {
        if (!(child instanceof Mesh)) {
          return
        }
        const positions = (child as Mesh).geometry.getAttribute('position')
        const p = new Vector3
        for (let i = 0; i < positions.count; i++) {
          p.fromBufferAttribute(positions, i).applyQuaternion(rotation).add(center)
          lowest = Math.min(lowest, p.y)
          farthest = Math.max(farthest, Math.hypot(p.x - x, p.z - z))
        }
      })
      expect(Math.abs(lowest - surfaceY)).toBeLessThan(0.005)
      expect(farthest).toBeLessThan(banquetPlate.radius)
      const up = new Vector3(0, 1, 0)
      up.applyQuaternion(rotation)
      if (piece.id.startsWith('sourdough-slice')) {
        expect(up.y).toBeGreaterThan(0.3)
        expect(up.y).toBeLessThan(0.85)
      } else {
        expect(up.y).toBeGreaterThan(0.97)
      }
    }
  })
})
