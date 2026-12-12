import {describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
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
import strangeRocks from '../../src/rooms/moonfall/rocks.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'
import {addCurioColliders} from './helpers/curioBody.ts'

await RAPIER.init()
const room = slopGallery.room('moonfall')
describe('the strange rocks', () => {
  test('the seed deals a few rocks of forms of their own, each lying in the crater, the first on the shelf inside its edge', () => {
    const counts = new Set<number>
    for (let seed = 0; seed < 64; seed++) {
      const deal = strangeRocks(seed)
      if (seed % 16 === 0) {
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
  })
  for (const [quality, {curveDetail}] of Object.entries(graphicsProfiles)) {
    test(`${quality}: every rock fits a dish’s triangle budget, its reach and its body, which weighs what it does`, () => {
      for (const {rock} of strangeRocks(7)) {
        const model = rock.createModel(curveDetail)
        try {
          const [{geometry}] = model.parts
          expect(triangleCount(geometry)).toBeLessThanOrEqual(quality === 'cinematic' ? 8192 : 2048)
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
  }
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
