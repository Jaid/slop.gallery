import type {Dish} from '../../src/dishes/index.ts'
import type {Plate} from '../../src/plates/index.ts'
import type {BanquetService} from '../../src/rooms/banquet/settings.ts'
import type {RapierRigidBody} from '@react-three/rapier'
import type {BufferGeometry, Node} from 'three/webgpu'

import {describe, expect, test} from 'bun:test'

import {CuboidCollider, RigidBody} from '@react-three/rapier'
import {radiansToDegrees} from 'math'
import {Fragment} from 'react'
import {Mesh, Quaternion, Raycaster, Vector3} from 'three/webgpu'

import Pickup from '../../src/components/Pickup/index.tsx'
import PlankTable from '../../src/components/PlankTable/index.tsx'
import {propObjects} from '../../src/components/Scene/GrabbableProp.tsx'
import {dishIds, loadDish} from '../../src/dishes/index.ts'
import {steeredOrb} from '../../src/lib/gallery/alchemy/steering.ts'
import {banquet, banquetTable} from '../../src/lib/gallery/banquet.ts'
import {PickupModel} from '../../src/lib/gallery/pickups/Pickup.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {woodFinishes} from '../../src/lib/materials/woods.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import {halloweenOrb} from '../../src/orbs/index.ts'
import {loadPlate, plateIds} from '../../src/plates/index.ts'
import BanquetSettings from '../../src/rooms/banquet/components/BanquetSettings/index.tsx'
import {banquetSettings} from '../../src/rooms/banquet/settings.ts'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const rimPadding = 0.045
const pointsOf = (geometry: BufferGeometry) => {
  const position = geometry.getAttribute('position')
  return Array.from({length: position.count}, (_, i) => new Vector3(position.getX(i), position.getY(i), position.getZ(i)))
}
/** how far the geometry reaches from its upright axis */
const reachOf = (geometry: BufferGeometry) => Math.max(...pointsOf(geometry).map(({x, z}) => Math.hypot(x, z)))
/** how far the body leans from upright, in degrees, whichever way it is turned */
const leanOf = (body: RapierRigidBody) => {
  const {x, z} = body.rotation()
  return 2 * radiansToDegrees(Math.asin(Math.hypot(x, z)))
}
/** the laid table, as the Banquet mounts it */
const Table = ({service}: {service: BanquetService}) => <>
  <group position={[banquet.center[0], 0, banquet.center[1]]}><PlankTable finish={woodFinishes.banquetTable} name='banquet-table' seed={2117} table={banquetTable} /></group>
  <BanquetSettings service={service} />
</>
type Serving = {
  dish: Dish
  plate: Plate
  scale: number
}
// Only bodies land.
const unseen = new PickupModel([])
/** Lets go of every serving over a plate of its own, side by side on a wide floor, as high above its well as `height`, and tells how each lies three seconds later. */
async function land(servings: ReadonlyArray<Serving>, height?: number) {
  const columns = Math.ceil(Math.sqrt(servings.length))
  const spacing = 0.6
  const reach = columns * spacing
  await using mounted = await mountPhysics(<>
    <RigidBody colliders={false} type='fixed'><CuboidCollider args={[reach, 0.05, reach]} position={[0, -0.05, 0]} /></RigidBody>
    {servings.map(({dish, plate, scale}, i) => {
      const x = (i % columns + 0.5) * spacing - reach / 2
      const z = (Math.floor(i / columns) + 0.5) * spacing - reach / 2
      return <Fragment key={i}>
        <Pickup id={`china-${i}`} item={plate} model={unseen} position={[x, 0, z]} rotation={[0, 0.9 * i, 0]} />
        <Pickup id={`food-${i}`} item={dish} model={unseen} position={[x, plate.wellHeight + (height ?? plate.dropHeight), z]} rotation={[0, 0.9 * i, 0]} scale={scale} />
      </Fragment>
    })}
  </>)
  for (let i = 0; i < 180; i++) {
    mounted.physics.step(1 / 60)
  }
  return servings.map(({dish, plate, scale}, i) => {
    const china = propObjects.get(`china-${i}`)!.body.translation()
    const {body} = propObjects.get(`food-${i}`)!
    const {x, y, z} = body.translation()
    return {
      name: `${dish.id} ×${scale.toFixed(2)} on ${plate.id}`,
      asleep: body.isSleeping(),
      lean: leanOf(body),
      off: Math.hypot(x - china.x, z - china.z),
      sunk: china.y + plate.wellHeight - y,
    }
  })
}
describe('the Banquet table', () => {
  test('the seed deals one matching service, with a dish and a plate inside each equal rectangle of a shared stretch', async () => {
    const counts = new Set<number>
    const menus = new Set<string>
    const china = new Set<string>
    const served = new Set<string>
    const pumpkinSeats = new Set<number>
    let pumpkinlessDeals = 0
    const xSpots = new Set<number>
    const spotsAlongCell = new Set<number>
    const spanShares: Array<number> = []
    const spanCenters: Array<number> = []
    const turns = new Set<number>
    const servedSmaller = new Set<string>
    const servedLarger = new Set<string>
    for (let seed = 0; seed < 128; seed++) {
      const service = await banquetSettings(seed)
      const {plate, settings, zSpan: [startZ, endZ]} = service
      const spanLength = endZ - startZ
      const cellLength = spanLength / settings.length
      spanShares.push(spanLength / banquetTable.length)
      spanCenters.push((startZ + endZ) / 2 - banquet.center[1])
      expect(startZ).toBeGreaterThanOrEqual(banquet.center[1] - banquetTable.length / 2 - 1e-9)
      expect(endZ).toBeLessThanOrEqual(banquet.center[1] + banquetTable.length / 2 + 1e-9)
      if (seed === 0 || seed === 106) {
        expect(await banquetSettings(seed)).toEqual(service)
      }
      const ids = settings.map(({dish}) => dish.id)
      counts.add(settings.length)
      menus.add(ids.join(','))
      china.add(plate.id)
      const uniqueDishes = new Set(ids)
      expect(uniqueDishes.size).toBe(settings.length)
      const pumpkinSeat = ids.indexOf('pumpkin')
      if (pumpkinSeat === -1) {
        pumpkinlessDeals++
      } else {
        pumpkinSeats.add(pumpkinSeat)
      }
      const propIds = new Set(settings.flatMap(({dish, plateId}) => [dish.propId, plateId]))
      expect(propIds.size).toBe(2 * settings.length)
      for (const [i, {dish, dishPosition, plateId, position: [x, y, z], rotation, scale}] of settings.entries()) {
        served.add(dish.id)
        xSpots.add(x)
        const along = z - (startZ + i * cellLength)
        spotsAlongCell.add(Math.round(1000 * along / cellLength))
        turns.add(rotation[1])
        const [smallest, normal, largest] = dish.scales
        expect(scale, dish.id).toBeGreaterThanOrEqual(smallest)
        expect(scale, dish.id).toBeLessThanOrEqual(largest)
        const side = scale < normal ? servedSmaller : servedLarger
        side.add(dish.id)
        expect(steeredOrb(plateId)).toBeUndefined()
        expect(steeredOrb(dish.propId)).toBe(dish.id === 'pumpkin' ? halloweenOrb : undefined)
        expect(y).toBe(banquetTable.height)
        expect(dishPosition).toEqual([x, y + plate.wellHeight + plate.dropHeight, z])
        const across = banquetTable.width / 2 - Math.abs(x - banquet.center[0])
        expect(Math.min(across, along, cellLength - along) - plate.radius).toBeGreaterThanOrEqual(rimPadding - 1e-9)
      }
    }
    expect(counts).toEqual(new Set([5, 6, 7, 8, 9, 10]))
    // The pumpkin is ordinary food: missing from some deals and served at any place in the others.
    expect(pumpkinlessDeals).toBeWithin(16, 112)
    expect(pumpkinSeats).toEqual(new Set(Array.from({length: 10}, (_, seat) => seat)))
    expect(Math.min(...spanShares)).toBeWithin(0.5 - 1e-9, 0.55)
    expect(Math.max(...spanShares)).toBeWithin(0.95, 1 + 1e-9)
    expect(Math.min(...spanCenters)).toBeLessThan(-0.1)
    expect(Math.max(...spanCenters)).toBeGreaterThan(0.1)
    expect(china).toEqual(new Set(plateIds))
    expect(served).toEqual(new Set(dishIds))
    // However lopsided its scales, each dish comes out on either side of its normal size.
    expect(servedSmaller).toEqual(served)
    expect(servedLarger).toEqual(served)
    // Not fixed place cards with only the menu shuffled.
    for (const choices of [menus, xSpots, spotsAlongCell, turns]) {
      expect(choices.size).toBeGreaterThan(64)
    }
  })
  for (const [quality, {curveDetail}] of Object.entries(graphicsProfiles)) {
    test(`${quality}: every serving is complete and stays within the rim of either plate at its largest`, async () => {
      const plates = await Promise.all(plateIds.map(loadPlate))
      for (const plate of plates) {
        // Even ten settings on half the tabletop must leave room to roll a position in both directions.
        expect(2 * (plate.radius + rimPadding)).toBeLessThan(Math.min(banquetTable.width, banquetTable.length / 2 / 10))
        const model = plate.createModel(curveDetail)
        for (const {geometry} of model.parts) {
          expect(reachOf(geometry)).toBeLessThanOrEqual(plate.radius + 1e-6)
        }
        model.dispose()
      }
      const narrowest = Math.min(...plates.map(({radius}) => radius))
      for (const id of dishIds) {
        const dish = await loadDish(id)
        expect(dish.id).toBe(id)
        const model = dish.createModel(curveDetail)
        for (const {geometry, material, name} of model.parts) {
          expect(triangleCount(geometry), id).toBeGreaterThan(0)
          // Plain materials share one shader, but only as long as their geometries carry the same attributes, whether it reads them or not.
          if (!Object.values(material).some(value => (value as Node | null | undefined)?.isNode)) {
            expect(new Set(Object.keys(geometry.attributes)), name).toEqual(new Set(['normal', 'position', material.vertexColors ? 'color' : 'uv']))
          }
          const {count} = geometry.getAttribute('position')
          for (const attr of Object.values(geometry.attributes)) {
            expect(attr.count, id).toBe(count)
            expect(attr.array.every(Number.isFinite), id).toBe(true)
          }
          expect(reachOf(geometry) * dish.scales[2], id).toBeLessThanOrEqual(narrowest)
        }
        model.dispose()
      }
    })
  }
  test('every dish drops onto either plate at each of its scales, coming to rest upright in its middle without sinking into the china', async () => {
    const dishes = await Promise.all(dishIds.map(loadDish))
    const ray = new Raycaster(new Vector3, new Vector3(0, -1, 0))
    const half = dishes.length / 2
    for (const id of plateIds) {
      const plate = await loadPlate(id)
      const china = plate.createModel(1)
      const meshes = china.parts.map(({geometry, material}) => new Mesh(geometry, material))
      const surface = (x: number, z: number) => {
        ray.ray.origin.set(x, 1, z)
        return ray.intersectObjects(meshes)[0]?.point.y ?? -Infinity
      }
      expect(surface(0, 0)).toBeCloseTo(plate.wellHeight, 6)
      expect(surface((plate.radius + plate.wellRadius) / 2, 0)).toBeGreaterThan(plate.wellHeight)
      const top = Math.max(...china.parts.flatMap(({geometry}) => pointsOf(geometry).map(({y}) => y)))
      for (const size of [0, 1, 2] as const) {
        for (const part of [dishes.slice(0, half), dishes.slice(half)]) {
          const service: BanquetService = {
            plate,
            zSpan: [0, 0],
            settings: part.map((dish, i) => {
              const z = banquet.center[1] + ((i + 0.5) / half - 0.5) * banquetTable.length
              return {
                plateId: `prop-plate-${id}-${i + 1}`,
                dish,
                position: [banquet.center[0], banquetTable.height, z],
                dishPosition: [banquet.center[0], banquetTable.height + plate.wellHeight + plate.dropHeight, z],
                rotation: [0, 0.9 * i + size, 0],
                scale: dish.scales[size],
              }
            }),
          }
          await using mounted = await mountPhysics(<Table service={service} />)
          for (let i = 0; i < 180; i++) {
            mounted.physics.step(1 / 60)
          }
          for (const {dish, plateId, scale} of service.settings) {
            const name = `${dish.id} ×${scale} on ${id}`
            const food = propObjects.get(dish.propId)!
            const support = propObjects.get(plateId)!.body.translation()
            const {x, y, z} = food.body.translation()
            expect(food.body.isSleeping(), name).toBe(true)
            expect(leanOf(food.body), name).toBeLessThan(0.5)
            expect(Math.hypot(x - support.x, z - support.z), name).toBeLessThan(0.004)
            const {x: qx, y: qy, z: qz, w} = food.body.rotation()
            const turn = new Quaternion(qx, qy, qz, w)
            let sunk = 0
            for (const point of food.group.children.flatMap(mesh => pointsOf((mesh as Mesh).geometry))) {
              point.multiplyScalar(scale).applyQuaternion(turn)
              point.x += x - support.x
              point.y += y - support.y
              point.z += z - support.z
              // Nothing higher than the lip can touch the china.
              if (point.y <= top) {
                sunk = Math.max(sunk, (Math.hypot(point.x, point.z) < plate.wellRadius - 0.001 ? plate.wellHeight : surface(point.x, point.z)) - point.y)
              }
            }
            expect(sunk, name).toBeLessThan(0.002)
          }
        }
      }
      china.dispose()
    }
  }, 30_000)
  test('every dish lands upright in the middle of either plate at sizes between its scales', async () => {
    const dishes = await Promise.all(dishIds.map(loadDish))
    // A flaw in a collider may only show within a few hundredths of a scale.
    const step = 0.02
    const servings = dishes.flatMap(dish => {
      const [smallest, normal, largest] = dish.scales
      const scales = Bun.env.BANQUET_STRESS === 'true' ? Array.from({length: Math.round((largest - smallest) / step) + 1}, (_, i) => smallest + step * i) : [(smallest + normal) / 2, (normal + largest) / 2]
      return scales.map(scale => ({
        dish,
        scale,
      }))
    })
    for (const id of plateIds) {
      const plate = await loadPlate(id)
      const landed = await land(servings.map(serving => ({
        ...serving,
        plate,
      })))
      expect(landed.filter(({asleep, lean, off, sunk}) => !asleep || lean > 0.5 || off > 0.004 || sunk > 0.002)).toEqual([])
    }
  }, 60_000)
  test('no dish falls through its plate when let go of a hand above it', async () => {
    const [dishes, plates] = await Promise.all([Promise.all(dishIds.map(loadDish)), Promise.all(plateIds.map(loadPlate))])
    const servings = plates.flatMap(plate => dishes.flatMap(dish => dish.scales.map(scale => ({
      dish,
      plate,
      scale,
    }))))
    for (const height of [0.05, 0.1, 0.15]) {
      const landed = await land(servings, height)
      // One that got through lies on the table, a whole well deeper than it should. The widest may wedge itself a little into the shoulder.
      expect(landed.filter(({sunk}, i) => sunk > servings[i].plate.wellHeight / 2), `from ${height} m`).toEqual([])
    }
  }, 60_000)
  test('food and china register separately, settle on one another and leave no invisible support after a pickup', async () => {
    // These two deals cover both services and all the dishes in the real Fiber/Rapier mount.
    for (const seed of [13, 100]) {
      const service = await banquetSettings(seed)
      await using mounted = await mountPhysics(<Table service={service} />)
      const step = (frames: number) => {
        for (let i = 0; i < frames; i++) {
          mounted.physics.step(1 / 60)
        }
      }
      for (const {dish, plateId, rotation: [, yaw]} of service.settings) {
        for (const id of [plateId, dish.propId]) {
          const {y, w} = propObjects.get(id)!.body.rotation()
          expect(Math.abs(y * Math.sin(yaw / 2) + w * Math.cos(yaw / 2)), id).toBeCloseTo(1, 5)
        }
      }
      step(240)
      for (const {dish, plateId, position: [x, , z], scale} of service.settings) {
        const china = propObjects.get(plateId)!
        const food = propObjects.get(dish.propId)!
        for (const [prop, mass] of [[china, service.plate.mass], [food, dish.mass * scale ** 3]] as const) {
          expect(prop.canGrab()).toBe(true)
          expect(prop.body.isDynamic()).toBe(true)
          expect(prop.mass()).toBeCloseTo(mass, 4)
          expect(prop.body.isSleeping()).toBe(true)
        }
        expect(food.group.children.every(mesh => mesh.scale.x === scale)).toBe(true)
        const position = food.body.translation()
        expect(Math.hypot(position.x - x, position.z - z), dish.id).toBeLessThan(0.004)
        expect(leanOf(food.body), dish.id).toBeLessThan(0.5)
        expect(china.body.translation().y).toBeCloseTo(banquetTable.height, 2)
        // The china carries nothing of the food, like the pool a crème caramel stands in.
        expect(china.group.children).toHaveLength(1)
        expect(china.grab()).toBe(true)
        expect(china.body.isEnabled()).toBe(false)
        expect(food.body.isEnabled()).toBe(true)
      }
      step(180)
      for (const {dish} of service.settings) {
        const food = propObjects.get(dish.propId)!
        expect(food.body.translation().y, dish.id).toBeCloseTo(banquetTable.height, 2)
        expect(food.grab()).toBe(true)
        expect(food.body.isEnabled()).toBe(false)
      }
    }
  }, 30_000)
})
