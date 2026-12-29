import {describe, expect, test} from 'bun:test'

import {Mesh, Raycaster, Vector3} from 'three/webgpu'

import PlankTable from '../../src/components/PlankTable/index.tsx'
import {propObjects} from '../../src/components/Scene/GrabbableProp.tsx'
import {dishIds, loadDish} from '../../src/dishes/index.ts'
import {steeredOrb} from '../../src/lib/gallery/alchemy/steering.ts'
import {banquet, banquetTable} from '../../src/lib/gallery/banquet.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {woodFinishes} from '../../src/lib/materials/woods.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import {halloweenOrb} from '../../src/orbs/index.ts'
import {loadPlate, plateIds} from '../../src/plates/index.ts'
import BanquetSettings from '../../src/rooms/banquet/components/BanquetSettings/index.tsx'
import {banquetSettings} from '../../src/rooms/banquet/settings.ts'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const rimPadding = 0.045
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
        expect(dishPosition).toEqual([x, y + plate.wellHeight, z])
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
    test(`${quality}: every complete serving fits either plate at each of its scales`, async () => {
      const ray = new Raycaster(new Vector3, new Vector3(0, -1, 0))
      const plates = await Promise.all(plateIds.map(async id => {
        const plate = await loadPlate(id)
        // Even ten settings on half the tabletop must leave room to roll a position in both directions.
        expect(2 * (plate.radius + rimPadding)).toBeLessThan(Math.min(banquetTable.width, banquetTable.length / 2 / 10))
        const model = plate.createModel(curveDetail)
        const meshes = model.parts.map(({geometry, material}) => new Mesh(geometry, material))
        const surface = (x: number, z: number) => {
          ray.ray.origin.set(x, 1, z)
          return ray.intersectObjects(meshes)[0]?.point.y ?? Infinity
        }
        expect(surface(0, 0)).toBeCloseTo(plate.wellHeight, 6)
        expect(surface((plate.radius + plate.wellRadius) / 2, 0)).toBeGreaterThan(plate.wellHeight)
        let top = 0
        for (const mesh of meshes) {
          const p = mesh.geometry.getAttribute('position')
          for (let i = 0; i < p.count; i++) {
            expect(Math.hypot(p.getX(i), p.getZ(i))).toBeLessThanOrEqual(plate.radius + 1e-6)
            top = Math.max(top, p.getY(i))
          }
        }
        return {
          plate,
          model,
          surface,
          top,
        }
      }))
      try {
        for (const id of dishIds) {
          const dish = await loadDish(id)
          expect(dish.id).toBe(id)
          const model = dish.createModel(curveDetail)
          try {
            const parts = [...model.parts, ...model.onPlate?.parts ?? []]
            const triangles = parts.reduce((sum, {geometry}) => sum + triangleCount(geometry), 0)
            expect(triangles, id).toBeGreaterThan(0)
            for (const {geometry} of parts) {
              const p = geometry.getAttribute('position')
              for (const attr of Object.values(geometry.attributes)) {
                expect(attr.count, id).toBe(p.count)
                expect(attr.array.every(Number.isFinite), id).toBe(true)
              }
              // Probe the actual shoulder outside the flat well; no garnish should hang off the lip or sink into it.
              // Only at its largest may a serving outgrow the well a little, the edge of its foot nestling into the shoulder.
              const [smallest, normal, largest] = dish.scales
              for (const {plate, surface, top} of plates) {
                for (const [scale, nestling] of [[smallest, 0.00001], [normal, 0.00001], [largest, 0.004]] as const) {
                  let clearance = Infinity
                  let reach = 0
                  for (let i = 0; i < p.count; i++) {
                    const x = p.getX(i) * scale
                    const y = plate.wellHeight + p.getY(i) * scale
                    const z = p.getZ(i) * scale
                    const out = Math.hypot(x, z)
                    reach = Math.max(reach, out)
                    // Nothing higher than the lip can touch the china.
                    if (y <= top) {
                      clearance = Math.min(clearance, y - (out < plate.wellRadius - 0.001 ? plate.wellHeight : surface(x, z)))
                    }
                  }
                  expect(clearance, `${id} ×${scale} on ${plate.id}`).toBeGreaterThan(-nestling)
                  expect(reach, `${id} ×${scale} on ${plate.id}`).toBeLessThanOrEqual(plate.radius)
                }
              }
            }
          } finally {
            model.dispose()
          }
        }
      } finally {
        for (const {model} of plates) {
          model.dispose()
        }
      }
    })
  }
  test('food and china register separately, settle on one another and leave no invisible support after a pickup', async () => {
    // These two deals cover both services and all the dishes in the real Fiber/Rapier mount.
    for (const seed of [13, 100]) {
      const service = await banquetSettings(seed)
      await using mounted = await mountPhysics(<>
        <group position={[banquet.center[0], 0, banquet.center[1]]}><PlankTable finish={woodFinishes.banquetTable} name='banquet-table' seed={2117} table={banquetTable} /></group>
        <BanquetSettings service={service} />
      </>)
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
      for (const {dish, dishPosition: [x, y, z], plateId, scale} of service.settings) {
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
        expect(Math.hypot(position.x - x, position.y - y, position.z - z), dish.id).toBeLessThan(0.004)
        // upright to within half a degree, whatever its scale
        const {x: leanX, z: leanZ} = food.body.rotation()
        expect(Math.hypot(leanX, leanZ), dish.id).toBeLessThan(0.0044)
        expect(china.body.translation().y).toBeCloseTo(banquetTable.height, 2)
        const spill = dish.id === 'creme-caramel' ? 'caramel-pool' : (dish.id === 'honeycomb' ? 'honey-spill' : undefined)
        if (spill) {
          expect(china.group.getObjectByName(spill)!.scale.x).toBe(scale)
          expect(food.group.getObjectByName(spill)).toBeUndefined()
        }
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
