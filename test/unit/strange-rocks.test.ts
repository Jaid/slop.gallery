import {describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {computeMeshVolume} from 'three-bvh-csg'
import {Box3, Euler, Quaternion, Vector3} from 'three/webgpu'

import {colliderGeometry} from '../../src/lib/gallery/architecture.ts'
import CrumbledStoneGeometry from '../../src/lib/gallery/CrumbledStoneGeometry.ts'
import {moonfallCrater} from '../../src/lib/gallery/moonfall/config.ts'
import CraterGeometry from '../../src/lib/gallery/moonfall/CraterGeometry.ts'
import {craterSurface} from '../../src/lib/gallery/moonfall/CraterSurface.ts'
import {salonSculptureSocket} from '../../src/lib/gallery/salon.ts'
import salonStoneMaterial from '../../src/lib/gallery/salonStoneMaterial.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {weldedSurfaceSkin} from '../../src/lib/physics/weldedSurface.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import cast from '../../src/rooms/moonfall/cast.ts'
import placeRocks, {loadRocks, rockRecipes} from '../../src/rooms/moonfall/rocks.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'
import {addCurioColliders} from './helpers/curioBody.ts'

await RAPIER.init()
const room = slopGallery.room('moonfall')
function strangeRocks(seed: number) {
  return placeRocks(seed, rockRecipes(seed).map(recipe => cast(recipe, graphicsProfiles.heavy.rockTriangles)))
}
describe('the strange rocks', () => {
  test('the seed deals a few rocks of forms of their own, each lying in the crater, the first on the shelf inside its edge', () => {
    const counts = new Set<number>
    for (let seed = 0; seed < 64; seed++) {
      const deal = strangeRocks(seed)
      if (seed === 0) {
        expect(strangeRocks(seed)).toEqual(deal)
      }
      counts.add(deal.length)
      const ids = new Set(deal.map(({rock}) => rock.propId))
      expect(ids.size).toBe(deal.length)
      expect(Math.hypot(deal[0].position[0], deal[0].position[2])).toBeGreaterThan(8.2)
      for (const {position: [x, y, z], rock} of deal) {
        const distance = Math.hypot(x, z)
        expect(distance).toBeLessThan(moonfallCrater.radius)
        // on the ground as it is collided with, over its skin
        expect(y - craterSurface().heightAt(x, z)!).toBeWithin(weldedSurfaceSkin - 1e-6, weldedSurfaceSkin + 0.06)
        expect(slopGallery.roomAt([room.center[0] + x, room.floorY + y + 0.05, room.center[1] + z])?.id).toBe('moonfall')
        expect(Math.max(...rock.form.size)).toBeWithin(0.11 - 1e-9, 0.25 + 1e-9)
      }
    }
    expect(counts).toEqual(new Set(Array.from({length: moonfallCrater.rocks[1] - moonfallCrater.rocks[0] + 1}, (_, i) => moonfallCrater.rocks[0] + i)))
  }, 60_000)
  test('the room’s worker hands back the same stones, in the same order', async () => {
    expect(await loadRocks(0, graphicsProfiles.fast.rockTriangles)).toEqual(strangeRocks(0))
  }, 10_000)
  test('only Cinematic refines the mesh, never the collider, placement or mass', async () => {
    const {cinematic, fast, heavy} = graphicsProfiles
    expect(fast.rockTriangles).toBe(heavy.rockTriangles)
    expect(cinematic.rockTriangles).toBeGreaterThan(heavy.rockTriangles)
    const base = strangeRocks(0)
    const fine = await loadRocks(0, cinematic.rockTriangles)
    expect(fine).toHaveLength(base.length)
    for (const [index, {position, rotation, rock}] of fine.entries()) {
      const original = base[index]
      expect(position).toEqual(original.position)
      expect(rotation).toEqual(original.rotation)
      expect(rock.mass).toBe(original.rock.mass)
      expect(rock.colliders).toEqual(original.rock.colliders)
      expect(rock.form.indices.length / 3).toBeWithin(cinematic.rockTriangles * 0.75, cinematic.rockTriangles + 1)
    }
  }, 60_000)
  test('each stone fits its triangles, reach and compound body', () => {
    for (const {rock} of strangeRocks(7)) {
      const model = rock.createModel()
      try {
        const [{geometry}] = model.parts
        expect(triangleCount(geometry)).toBeLessThanOrEqual(graphicsProfiles.heavy.rockTriangles)
        expect(computeMeshVolume(geometry) / rock.form.volume).toBeWithin(0.94, 1.06)
        for (const attribute of Object.values(geometry.attributes)) {
          expect(attribute.array.every(Number.isFinite)).toBe(true)
        }
        const bounds = new Box3
        bounds.setFromBufferAttribute(geometry.getAttribute('position') as never)
        expect(bounds.getSize(new Vector3).length() / 2).toBeLessThan(rock.reach)
        expect(bounds.min.y).toBeCloseTo(0, 3)
        const [width, height, depth] = rock.form.size
        for (const [axis, size] of [['x', width], ['y', height], ['z', depth]] as const) {
          expect(bounds.max[axis] - bounds.min[axis]).toBeCloseTo(size, 2)
        }
        expect(rock.colliders.reduce((sum, {mass}) => sum + mass, 0)).toBeCloseTo(rock.mass, 9)
        expect(rock.colliders.every(({args}) => args.every(value => value > 0))).toBe(true)
      } finally {
        model.dispose()
      }
    }
  })
  test('the compound follows individual cut blobs, including their turns, and the feet do not count twice toward its mass', () => {
    const families = new Set<string>
    for (let seed = 0; seed < 6; seed++) {
      for (const recipe of rockRecipes(seed)) {
        families.add(recipe.preset)
        const {shapes} = cast(recipe, graphicsProfiles.heavy.rockTriangles)
        const lobes = shapes.filter(shape => shape.kind === 'box')
        expect(lobes.length).toBeGreaterThan(1)
        expect(lobes.length).toBeLessThanOrEqual(recipe.blobs)
        for (const lobe of lobes) {
          expect(lobe.rotation?.[1]).toBeFinite()
          expect(lobe.border).toBeGreaterThan(0)
          expect(lobe.position[1] - lobe.size[1] / 2).toBeGreaterThan(0)
        }
        expect(shapes.filter(shape => shape.kind === 'cylinder' && shape.density === 0)).toHaveLength(3)
      }
    }
    expect(families).toEqual(new Set(['meld', 'crag', 'river', 'colony']))
  }, 10_000)
  test('every rock is of the Salon’s stone, the very material of the sculpture’s socket, with the socket’s attributes, so it draws with the socket’s pipelines', () => {
    const socket = new CrumbledStoneGeometry(salonSculptureSocket.size)
    try {
      for (const {rock} of strangeRocks(3)) {
        const model = rock.createModel()
        const [{geometry, material}] = model.parts
        expect(material).toBe(salonStoneMaterial())
        expect(Object.keys(geometry.attributes).toSorted()).toEqual(Object.keys(socket.attributes).toSorted())
        for (const [name, attribute] of Object.entries(geometry.attributes)) {
          expect(attribute.itemSize).toBe(socket.getAttribute(name).itemSize)
        }
        model.dispose()
        expect(salonStoneMaterial()).toBe(material)
      }
    } finally {
      socket.dispose()
    }
  })
  test('every rock of many deals comes to rest on the crater’s ground right where it lies, without sliding or creeping', () => {
    const geometry = new CraterGeometry
    const parts = [geometry.floor, geometry.terrain, geometry.rocks].map(colliderGeometry)
    try {
      for (let seed = 0; seed < 24; seed++) {
        const world = new RAPIER.World({
          x: 0,
          y: -9.81,
          z: 0,
        })
        world.timestep = 1 / 60
        try {
          for (const args of parts) {
            world.createCollider(RAPIER.ColliderDesc.trimesh(...args, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setContactSkin(weldedSurfaceSkin))
          }
          const deal = strangeRocks(seed)
          const bodies = deal.map(({position, rock, rotation}) => {
            const turn = new Quaternion
            turn.setFromEuler(new Euler(...rotation))
            const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...position).setRotation(turn).setCcdEnabled(true))
            addCurioColliders(RAPIER, world, body, rock)
            expect(body.numColliders()).toBe(rock.shapes.length)
            expect(body.mass()).toBeCloseTo(rock.mass, 4)
            return body
          })
          for (let step = 0; step < 60 * 4; step++) {
            world.step()
          }
          for (const [index, {position: [x, y, z], rock}] of deal.entries()) {
            const body = bodies[index]
            const place = body.translation()
            expect(body.isSleeping(), `seed ${seed} ${rock.id}`).toBe(true)
            expect(Math.hypot(place.x - x, place.z - z), `seed ${seed} ${rock.id}`).toBeLessThan(0.03)
            expect(Math.abs(place.y - y), `seed ${seed} ${rock.id}`).toBeLessThan(0.03)
          }
        } finally {
          world.free()
        }
      }
    } finally {
      geometry.dispose()
    }
  }, 30_000)
})
