import type {Vec3} from '../../src/lib/gallery/types.ts'

import {afterAll, beforeAll, describe, expect, test} from 'bun:test'

import {Ray} from '@dimforge/rapier3d-compat'
import EgoMotor from 'ego-player/motor'
import {Matrix4, MeshBasicMaterial, PerspectiveCamera, Quaternion, Vector3} from 'three/webgpu'

import WallSurface from '../../src/components/Scene/WallSurface.tsx'
import {portraitFrame} from '../../src/frames/index.ts'
import {corniceBands, openingPlinth, wallFace, wallOpeningTrim} from '../../src/lib/gallery/architectureDimensions.ts'
import {insidePolygon, polygonArea} from '../../src/lib/gallery/floorPolygons.ts'
import {frescoLayout, pompeianFresco, pompeianUpperStory} from '../../src/lib/gallery/fresco.ts'
import {balconyEdge, lobbyBalcony, onLobbyBalcony} from '../../src/lib/gallery/lobbyBalcony.ts'
import {shoulder, vaultRibs} from '../../src/lib/gallery/lobbyVault.ts'
import {portraitLabelLayout} from '../../src/lib/gallery/portraitLabel.ts'
import {portals, roomContaining, visibleRegions} from '../../src/lib/gallery/roomVisibility.ts'
import salon, {salonBench, salonCeiling, salonSculptureSocket} from '../../src/lib/gallery/salon.ts'
import {salonDeck, salonDeckPieces, salonMezzanine, salonMezzanineDoor, salonWellEdge} from '../../src/lib/gallery/salonMezzanine.ts'
import {bandsOf} from '../../src/lib/materials/salon/wallLayout.ts'
import {insideOpening, wallCoordinates, wallPosition} from '../../src/lib/placement/wallGeometry.ts'
import LobbyBalcony from '../../src/rooms/lobby/components/LobbyBalcony/index.tsx'
import SalonMezzanine from '../../src/rooms/salon/components/SalonMezzanine/index.tsx'
import gallery from '../../src/worlds/gallery/index.ts'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const {ceilingY, floorY: deckY, halfX, halfZ, size: [width, depth], soffitY} = salonMezzanine
const [centerX, centerZ] = salon.center
const {opening, z: doorZ} = salonMezzanineDoor
const doorX = lobbyBalcony.outerX
const inward = gallery.wall('salon-upper_west')!
const outward = gallery.wall('lobby-upper_east')!
/** the middles of the walks: west, east, north and south */
const walks = [
  [(doorX + centerX - halfX) / 2, centerZ],
  [(centerX + halfX + centerX + width / 2) / 2, centerZ],
  [centerX, centerZ - (halfZ + depth / 2) / 2],
  [centerX, centerZ + (halfZ + depth / 2) / 2],
] as const
const viewProjection = (position: Vec3, target: Vec3) => {
  const camera = new PerspectiveCamera(70, 16 / 9, 0.05, 90)
  camera.position.set(...position)
  camera.lookAt(...target)
  camera.updateMatrixWorld()
  const matrix = new Matrix4
  return matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
}
test('the doorway cuts both upper walls at the same place, in the bay of the Lobby’s picture wall between two stone piers, and both decks run level up to it', () => {
  // The spot an owner’s dump aimed at.
  const [front, behind] = [outward, inward].map(wall => wall.holes![0])
  expect(insideOpening(front, wallCoordinates(outward, [8.895, 7.761, -22.008]), 7.761 - deckY)).toBe(true)
  for (const [wall, hole] of [[outward, front], [inward, behind]] as const) {
    const [x, , z] = wallPosition(wall, hole.u, deckY, 0)
    expect(x).toBeCloseTo(doorX, 9)
    expect(z).toBeCloseTo(doorZ, 9)
    expect(wall.center[1]).toBe(deckY)
    expect(hole).toMatchObject(opening)
  }
  // The casing and its plinths stay clear of the piers and under the Lobby’s stone band, the Salon’s frieze and its cornice.
  const reach = opening.width / 2 + wallOpeningTrim / 2 + openingPlinth.width / 2
  const middleZ = gallery.room('lobby').center[1]
  for (const {z} of vaultRibs()) {
    expect(Math.abs(middleZ + z - doorZ)).toBeGreaterThan(reach + 0.15)
  }
  const crown = opening.height + wallOpeningTrim
  expect(deckY + crown).toBeLessThan(shoulder.y - 0.084)
  expect(crown).toBeLessThan(pompeianUpperStory.frieze[0])
  expect(pompeianUpperStory.frieze[1]).toBeLessThan(salonMezzanine.wallHeight - corniceBands[0].drop - corniceBands[0].height / 2)
  // Clear of either guard in front of the whole doorway.
  for (const across of [-1, 0, 1]) {
    const z = doorZ + across * opening.width / 2
    expect(onLobbyBalcony(doorX - 1.5, z)).toBe(true)
    expect(insidePolygon(balconyEdge(lobbyBalcony.guard.inset + 0.3), doorX - 1.5, z)).toBe(false)
    expect(insidePolygon(salonWellEdge(salonMezzanine.guard.inset + 0.3), doorX + 1.5 - centerX, z - centerZ)).toBe(false)
  }
  for (const way of [-1, 1]) {
    const point: Vec3 = [doorX + way * 0.01, deckY + 1.6, doorZ]
    expect(gallery.contains(point)).toBe(true)
    expect(gallery.floorHeight(point)).toBeCloseTo(deckY, 9)
    expect(gallery.roomAt(point)?.id).toBe(way > 0 ? 'salon' : 'lobby')
    expect(roomContaining(point)).toBe(way > 0 ? 'salon' : 'lobby')
  }
})
test('the walks surround the well over the sculpture, each wide enough to pass on, and the deck’s convex pieces fill the plan round it', () => {
  const [[socketX, , socketZ], [socketWidth, , socketDepth]] = [salonSculptureSocket.position, salonSculptureSocket.size]
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      expect(insidePolygon(salonDeck.well, socketX + x * socketWidth / 2, socketZ + z * socketDepth / 2)).toBe(true)
    }
  }
  expect(insidePolygon(salonDeck.well, salonBench.position[0], salonBench.position[2])).toBe(true)
  expect(width / 2 - wallFace - halfX - salonMezzanine.guard.inset).toBeGreaterThan(2)
  expect(salonDeckPieces.reduce((sum, piece) => sum + polygonArea(piece), 0)).toBeCloseTo(width * depth - polygonArea(salonMezzanine.well), 9)
})
test('the floor follows the deck over its plan only, and both stories are the Salon’s', () => {
  for (const [x, z] of walks) {
    expect(gallery.floorHeight([x, deckY + 1.6, z])).toBe(deckY)
    expect(gallery.roomAt([x, deckY + 1.6, z])?.id).toBe('salon')
    expect(gallery.contains([x, deckY + 1.6, z])).toBe(true)
    // Under the soffit, a visitor stands on the ground floor.
    expect(gallery.floorHeight([x, soffitY - 0.001, z])).toBe(0)
    expect(gallery.roomAt([x, 1.6, z])?.id).toBe('salon')
  }
  for (const y of [1.6, deckY + 1.6, ceilingY + 2]) {
    expect(gallery.floorHeight([centerX, y, centerZ])).toBe(0)
    expect(gallery.contains([centerX, y, centerZ])).toBe(true)
    expect(gallery.roomAt([centerX, y, centerZ])?.id).toBe('salon')
  }
  // The roof over the east of the ground floor is outside.
  const east = centerX + (width + salon.size[0]) / 4
  expect(gallery.contains([east, 1.6, centerZ])).toBe(true)
  expect(gallery.contains([east, deckY + 1.6, centerZ])).toBe(false)
  // The west of it lies under the Lobby’s balcony.
  expect(gallery.roomAt([doorX - 0.5, 1.6, centerZ])?.id).toBe('salon')
  expect(gallery.roomAt([doorX - 0.5, deckY + 1.6, centerZ])?.id).toBe('lobby')
})
test('the aim passes through the doorway and across the well, but neither through the deck nor through the guard', () => {
  const slots = gallery.room('salon').slots().filter(slot => slot.wallId.startsWith('salon-upper_'))
  expect(new Set(slots.map(slot => slot.wallId)).size).toBe(4)
  const across = slots.find(slot => slot.id === 'salon-upper_east_2')!
  const [x, y, z] = across.position
  // From the Lobby’s walk through the doorway and over the guards onto the work that faces it, out of reach but not out of sight.
  const from: Vec3 = [doorX - 1, y, doorZ]
  const sight: Vec3 = [x - from[0], 0, z - from[2]]
  expect(gallery.placement.findPlacement(from, sight, across.width, across.height, [])).toMatchObject({wallId: 'salon-upper_east'})
  expect(gallery.wallDistance(from, [1, 0, 0])).toBeGreaterThan(width)
  for (const slot of slots) {
    const [sx, sy, sz] = slot.position
    const normal = [Math.sin(slot.rotation), Math.cos(slot.rotation)]
    const near: Vec3 = [sx + normal[0] * 1.5, sy, sz + normal[1] * 1.5]
    expect(gallery.floorHeight(near)).toBe(deckY)
    expect(gallery.placement.findPlacement(near, [-normal[0], 0, -normal[1]], slot.width, slot.height, [])).toMatchObject({
      wallId: slot.wallId,
      valid: true,
      inReach: true,
    })
    // From under the deck at the foot of the same wall, the soffit stops the aim.
    const below: Vec3 = [near[0], 1.6, near[2]]
    const toward: Vec3 = [sx - below[0], sy - below[1], sz - below[2]]
    expect(salonDeck.rayDistance(below, toward)).toBeLessThan(1)
    expect(gallery.placement.findPlacement(below, toward, slot.width, slot.height, [])).toBeNull()
  }
  // From the strip of the ground floor beyond the upper wall, too, and the other way from the walk onto the works downstairs.
  expect(salonDeck.rayDistance([centerX + width / 2 + 0.5, 1.6, centerZ], [0, 1, 0])).toBeCloseTo(soffitY - 1.6, 9)
  expect(salonDeck.rayDistance([walks[0][0], deckY + 1.6, centerZ], [0, -1, 0])).toBeCloseTo(1.6, 9)
  // Level at the height of the rails, the guard stops it.
  expect(salonDeck.rayDistance([walks[0][0], deckY + 0.5, centerZ], [1, 0, 0])).toBeCloseTo(centerX - halfX - salonMezzanine.guard.inset - walks[0][0], 9)
})
test('every work upstairs hangs inside the frame of a panel of the fresco, name plate included', () => {
  const {fillet} = pompeianFresco
  const {frameRise, frieze: [friezeY], socle} = pompeianUpperStory
  const upstairs = gallery.room('salon').slots().filter(({wallId}) => wallId.startsWith('salon-upper_'))
  expect(upstairs).toHaveLength(13)
  for (const slot of upstairs) {
    const wall = gallery.wall(slot.wallId)!
    const panels = frescoLayout(wall).panels.filter(panel => !panel.pierced)
    const u = wallCoordinates(wall, slot.position)
    const panel = panels.find(({u: [from, to]}) => u > from && u < to)
    expect(panel, slot.id).toBeDefined()
    expect(u).toBeCloseTo((panel!.u[0] + panel!.u[1]) / 2, 2)
    const {reach} = portraitFrame('velvet')
    const middle = slot.position[1] - deckY
    expect(middle + portraitLabelLayout(slot.height, reach).bottom).toBeGreaterThan(socle + fillet + frameRise)
    expect(middle + slot.height / 2 + reach).toBeLessThan(friezeY - frameRise)
    expect(slot.width / 2 + reach).toBeLessThan((panel!.u[1] - panel!.u[0]) / 2 - pompeianFresco.frameInset)
  }
  expect(bandsOf('upper_west')).toHaveLength(3)
})
test('both stories show through the doorway, and its reflection through a portal of its own under the floor', () => {
  const doorways = portals.filter(({rooms, box}) => rooms.includes('salon') && rooms.includes('lobby') && box.containsPoint(new Vector3(doorX, deckY + 1, doorZ)))
  expect(doorways).toHaveLength(1)
  expect(doorways[0].box.min.y).toBeCloseTo(deckY, 9)
  const reflected = portals.filter(({rooms, box, reflectionOnly}) => reflectionOnly && rooms.includes('salon') && box.containsPoint(new Vector3(doorX, -deckY - 1, doorZ)))
  expect(reflected).toHaveLength(1)
  expect(visibleRegions(['lobby'], viewProjection([-7, deckY + 1.6, doorZ], [doorX, deckY + 1.6, doorZ])).has('salon')).toBe(true)
  expect(visibleRegions(['salon'], viewProjection([centerX + 4, deckY + 1.6, doorZ], [doorX, deckY + 1.6, doorZ])).has('lobby')).toBe(true)
  // On to the Hallway’s west arch at the far end of the Lobby’s balcony.
  expect(visibleRegions(['salon'], viewProjection([doorX + 1, deckY + 1.6, doorZ - 1.9], [-6.6, deckY + 1.4, 8])).has('hallway')).toBe(true)
  for (const lamp of ['lobby-chandelier_north', 'lobby-chandelier_middle', 'lobby-chandelier_south', 'hallway-west']) {
    expect(gallery.lampFences(gallery.lamps().find(({id}) => id === lamp)!)).toContain('salon')
  }
})
describe('the mezzanine as mounted', () => {
  const material = new MeshBasicMaterial
  let mounted: Awaited<ReturnType<typeof mountPhysics>>
  beforeAll(async () => {
    mounted = await mountPhysics(<>
      <LobbyBalcony stone={material} />
      <group position={[centerX, 0, centerZ]}><SalonMezzanine stucco={material} /></group>
      {gallery.walls.filter(wall => wall === outward || wall.id.startsWith('salon-upper_')).map(wall => <WallSurface key={wall.id} material={material} surfaceMaterial={material} wall={wall} />)}
    </>)
    mounted.physics.step(1 / 60)
  })
  afterAll(async () => {
    await mounted[Symbol.asyncDispose]()
    material.dispose()
  })
  const ray = ([x, y, z]: Vec3, [dx, dy, dz]: Vec3, reach: number) => mounted.physics.world.castRay(new Ray({
    x,
    y,
    z,
  }, {
    x: dx,
    y: dy,
    z: dz,
  }), reach, true)?.timeOfImpact
  test('the floor runs on from the Lobby’s walk through the doorway and all round the well, without a step or a gap', () => {
    for (let x = doorX - 1.5; x <= doorX + 1.5; x += 0.05) {
      for (const across of [-1, 0, 1]) {
        expect(ray([x, deckY + 1, doorZ + across], [0, -1, 0], 1.5)).toBeCloseTo(1, 4)
      }
    }
    const loop = salonWellEdge(1)
    for (const [index, [ax, az]] of loop.entries()) {
      const [bx, bz] = loop[(index + 1) % loop.length]
      for (let share = 0; share < 1; share += 0.05) {
        const [x, z] = [centerX + ax + (bx - ax) * share, centerZ + az + (bz - az) * share]
        expect(ray([x, deckY + 1, z], [0, -1, 0], 1.5)).toBeCloseTo(1, 4)
        expect(gallery.floorHeight([x, deckY + 1, z])).toBe(deckY)
      }
    }
  })
  test('the doorway is clear from one walk to the other, as high and wide as a visitor, and the walls beside it are closed', () => {
    for (const across of [-opening.width / 2 + 0.15, 0, opening.width / 2 - 0.15]) {
      for (const height of [0.3, 1, 1.85]) {
        expect(ray([doorX - 1.5, deckY + height, doorZ + across], [1, 0, 0], 3)).toBeUndefined()
      }
    }
    for (const across of [-1, 1]) {
      const z = doorZ + across * (opening.width / 2 + 0.8)
      expect(ray([doorX - 1.5, deckY + 1.5, z], [1, 0, 0], 3)).toBeLessThan(1.5)
      expect(ray([doorX + 1.5, deckY + 1.5, z], [-1, 0, 0], 3)).toBeLessThan(1.5)
    }
  })
  test('a guard stops visitors on every side of the well, its clipped corners included, and the well is open down to the ground floor', () => {
    const edge = salonWellEdge(0.6)
    for (const [index, [ax, az]] of edge.entries()) {
      const [bx, bz] = edge[(index + 1) % edge.length]
      const [dx, dz] = [bx - ax, bz - az]
      const length = Math.hypot(dx, dz)
      // toward the middle of the well, square to the edge
      const sign = Math.sign(-(ax * -dz + az * dx))
      const direction: Vec3 = [sign * -dz / length, 0, sign * dx / length]
      for (const share of [0.2, 0.5, 0.8]) {
        const [x, z] = [centerX + ax + dx * share, centerZ + az + dz * share]
        // The handrail runs all round; the guard’s panels are open.
        expect(ray([x, deckY + salonMezzanine.guard.height, z], direction, 1)).toBeCloseTo(0.6 - salonMezzanine.guard.inset - 0.049, 1)
        expect(ray([x, deckY + 1.6, z], direction, 1)).toBeUndefined()
      }
    }
    for (const [x, z] of [[0, 0], [halfX - 0.1, 0], [0, halfZ - 0.1], [-halfX + 0.5, -halfZ + 0.9]]) {
      expect(ray([centerX + x, deckY + 1.6, centerZ + z], [0, -1, 0], deckY + 1)).toBeUndefined()
    }
  })
  test('a visitor walks from the Lobby’s balcony through the doorway, once round the well and back out, and the guard stops a sprint across it', () => {
    const {rapier, world} = mounted.physics
    const body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(doorX - 1.5, deckY + 0.04, doorZ + 3))
    const collider = world.createCollider(rapier.ColliderDesc.capsule(0.5, 0.3).setTranslation(0, 0.8, 0), body)
    const motor = new EgoMotor(rapier, world, body, collider)
    const up = new Vector3(0, 1, 0)
    const facing = new Quaternion
    const toward = (x: number, z: number, sprint = false) => {
      const at = body.translation()
      facing.setFromAxisAngle(up, Math.atan2(at.x - x, at.z - z))
      motor.step(world.timestep, {
        forward: true,
        sprint,
      }, facing)
      world.step()
      return Math.hypot(body.translation().x - x, body.translation().z - z)
    }
    try {
      const round = salonWellEdge(1.1).map(([x, z]) => [centerX + x, centerZ + z] as const)
      const route = [[doorX - 1.2, doorZ], [doorX + 1.1, doorZ], ...round, round[0], [doorX + 1.1, doorZ], [doorX - 1.2, doorZ]] as const
      for (const [x, z] of route) {
        let steps = 0
        while (toward(x, z) > 0.2) {
          steps++
          expect(steps, `to ${x}, ${z}`).toBeLessThan(900)
          if (steps > 20) {
            expect(Math.abs(body.translation().y - deckY)).toBeLessThan(0.06)
          }
        }
      }
      // Straight on through the doorway at the well, as fast as it goes.
      for (let step = 0; step < 240; step++) {
        toward(centerX + 4, doorZ, true)
      }
      expect(body.translation().x).toBeGreaterThan(doorX + 1)
      expect(body.translation().x).toBeLessThan(centerX - halfX)
      expect(Math.abs(body.translation().y - deckY)).toBeLessThan(0.06)
    } finally {
      motor.dispose()
      world.removeRigidBody(body)
    }
  })
  test('the ceiling closes the ground floor off all round the well, out to its own walls', () => {
    for (const x of [-salon.size[0] / 2 + 0.2, -halfX - 0.6, halfX + 0.6, salon.size[0] / 2 - 0.2]) {
      for (let z = -depth / 2 + 0.2; z < depth / 2; z += 0.5) {
        const up = ray([centerX + x, 2, centerZ + z], [0, 1, 0], 5)!
        expect(up + 2).toBeLessThanOrEqual(salonCeiling.underside + 1e-4)
        expect(up + 2).toBeGreaterThan(salonCeiling.underside - 0.2)
      }
    }
  })
})
