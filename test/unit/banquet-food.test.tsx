import {describe, expect, test} from 'bun:test'

import {Mesh, MeshBasicMaterial, Raycaster, Texture, Vector3} from 'three/webgpu'

import Curio from '../../src/components/Curio/index.tsx'
import {banquet, banquetPlates, banquetTable, plateWellHeight} from '../../src/lib/gallery/banquet.ts'
import {curios} from '../../src/lib/gallery/curios/index.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import BanquetRoom from '../../src/rooms/banquet/components/BanquetRoom/index.tsx'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const food = curios.filter(curio => curio.room === 'banquet')
const menu = {
  brie: ['brie', 'cracker', 'cracker-2', 'cracker-3'],
  grapes: ['grapes'],
  turkey: ['roast-turkey'],
  pumpkin: ['pumpkin'],
  pie: ['lattice-pie'],
} as const
const [cx, cz] = banquet.center
const seat = banquetTable.height + plateWellHeight
describe('the five settings on the Banquet table', () => {
  for (const [preset, {curveDetail}] of Object.entries(graphicsProfiles)) {
    test(`in ${preset}, each piece fits its own plate and triangle budget, counting every part of it`, () => {
      const limit = preset === 'cinematic' ? 8192 : 2048
      expect(food.map(c => c.id).toSorted()).toEqual(Object.values(menu).flat().toSorted())
      for (const id of Object.keys(menu) as Array<keyof typeof menu>) {
        const {center: [px, pz], radii: [rx, rz]} = banquetPlates[id]
        expect(Math.abs(px) + rx).toBeLessThan(banquetTable.width / 2)
        expect(Math.abs(pz) + rz).toBeLessThan(banquetTable.length / 2)
        for (const dish of menu[id]) {
          const curio = food.find(f => f.id === dish)!
          const model = curio.createModel(curveDetail)
          try {
            const tris = model.parts.reduce((n, {geometry}) => n + triangleCount(geometry), 0)
            expect(tris, dish).toBeGreaterThan(0)
            expect(tris, dish).toBeLessThanOrEqual(limit)
            const [x, , z] = curio.position
            const [, yaw] = curio.rotation
            let reach = 0
            for (const {geometry} of model.parts) {
              const p = geometry.getAttribute('position')
              for (let i = 0; i < p.count; i++) {
                const dx = x - cx - px + p.getX(i) * Math.cos(yaw) + p.getZ(i) * Math.sin(yaw)
                const dz = z - cz - pz - p.getX(i) * Math.sin(yaw) + p.getZ(i) * Math.cos(yaw)
                reach = Math.max(reach, Math.hypot(dx / rx, dz / rz))
              }
            }
            expect(reach, dish).toBeLessThan(1)
          } finally {
            model.dispose()
          }
        }
      }
    })
  }
  test('the pie’s strips alternate over and under, with fruit showing through the open squares', () => {
    const pie = food.find(f => f.id === 'lattice-pie')!
    for (const detail of [1, 2]) {
      const model = pie.createModel(detail)
      try {
        const [pastry, fruit] = model.parts.map(({geometry, material}) => new Mesh(geometry, material))
        const ray = new Raycaster(new Vector3, new Vector3(0, -1, 0))
        const first = (x: number, z: number) => {
          ray.ray.origin.set(x, 1, z)
          return ray.intersectObjects([pastry, fruit])[0]
        }
        for (const i of [-1, 0, 1]) {
          for (const j of [-1, 0, 1]) {
            const x = i * 0.047
            const z = j * 0.047
            // Just clear of each crossing, each ray sees only one of the two bands.
            const warp = first(x, z + 0.012)
            const weft = first(x + 0.012, z)
            expect(warp.object).toBe(pastry)
            expect(weft.object).toBe(pastry)
            expect((warp.point.y - weft.point.y) * ((i + j) % 2 ? -1 : 1)).toBeGreaterThan(0.002)
            expect(first(x + 0.0235, z + 0.0235).object).toBe(fruit)
          }
        }
      } finally {
        model.dispose()
      }
    }
  })
  test('the china sits on the wood, and all the loose food (including the pumpkin) sleeps upright on the china, not in it', async () => {
    const glass = new MeshBasicMaterial
    const texture = new Texture
    await using mounted = await mountPhysics(<>
      <BanquetRoom glass={glass} stone={texture} wood={texture} />
      {food.map(curio => <Curio key={curio.id} curio={curio} />)}
    </>)
    const {rigidBodyStates, step} = mounted.physics
    const states = rigidBodyStates.values().toArray()
    const plates = states.find(({object}) => object.name === 'banquet-plates')!
    const meshes = plates.object.getObjectsByProperty('isMesh', true) as Array<Mesh>
    expect(meshes.map(m => m.name).toSorted()).toEqual(Object.keys(menu).map(id => `banquet-plate-${id}`).toSorted())
    for (const [id, {center: [x, z]}] of Object.entries(banquetPlates)) {
      const plate = meshes.find(mesh => mesh.name === `banquet-plate-${id}`)!
      expect(plate.getWorldPosition(new Vector3).toArray()).toEqual([cx + x, banquetTable.height, cz + z])
    }
    for (let i = 0; i < 240; i++) {
      step(1 / 60)
    }
    for (const curio of food) {
      const {rigidBody} = states.find(({object}) => object.getObjectByName(curio.propId))!
      const {x, y, z} = rigidBody.translation()
      expect(rigidBody.isSleeping(), curio.id).toBe(true)
      expect(Math.abs(seat - y), curio.id).toBeLessThan(0.005)
      expect(Math.hypot(x - curio.position[0], z - curio.position[2]), curio.id).toBeLessThan(0.008)
      // Its own up still points up, regardless of its yaw.
      const q = rigidBody.rotation()
      expect(1 - 2 * (q.x ** 2 + q.z ** 2), curio.id).toBeGreaterThan(0.99)
      expect(rigidBody.isDynamic(), curio.id).toBe(true)
    }
    glass.dispose()
    texture.dispose()
  })
})
