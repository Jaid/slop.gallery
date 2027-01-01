import type {Vec3} from '../../src/lib/gallery/types.ts'
import type {Group} from 'three/webgpu'

import {expect, test} from 'bun:test'

import {defaultEgoOptions} from 'ego-player/motor'
import {createRef} from 'react'
import {MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import WallSurface from '../../src/components/Scene/WallSurface.tsx'
import {insidePolygon, polygonCentroid} from '../../src/lib/gallery/floorPolygons.ts'
import {lobbyBalcony, salonArch} from '../../src/lib/gallery/lobbyBalcony.ts'
import {roomContaining} from '../../src/lib/gallery/roomVisibility.ts'
import {salonMezzanine} from '../../src/lib/gallery/salonMezzanine.ts'
import {wallPosition} from '../../src/lib/placement/wallGeometry.ts'
import LobbyBalcony from '../../src/rooms/lobby/components/LobbyBalcony/index.tsx'
import SalonMezzanine from '../../src/rooms/salon/components/SalonMezzanine/index.tsx'
import gallery from '../../src/worlds/gallery/index.ts'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const {floorY, guard, rail, well} = salonMezzanine
const eye = floorY + defaultEgoOptions.eyeHeight
const lobbyWall = gallery.wall('lobby-upper_east')!
const salonWall = gallery.wall('salon-upper_west')!
test('the arch occupies the third east picture bay, one meter past the glass downstairs', () => {
  expect(floorY).toBe(lobbyBalcony.floorY)
  for (const [wall, name] of [[lobbyWall, 'salon'], [salonWall, 'lobby']] as const) {
    const hole = wall.holes!.find(entry => entry.name === name)!
    expect(hole).toMatchObject(salonArch)
    const [x, y, z] = wallPosition(wall, hole.u, wall.center[1], 0)
    expect(x).toBeCloseTo(9, 9)
    expect(y).toBeCloseTo(6.2, 9)
    expect(z).toBeCloseTo(-22, 9)
    expect(gallery.placement.placementIssue(wall, wallPosition(wall, hole.u, eye), 0.8, 0.8, [])).toBe('doorway')
  }
  for (const [x, room] of [[8.99, 'lobby'], [9.01, 'salon']] as const) {
    const at: Vec3 = [x, eye, -22]
    expect(gallery.contains(at)).toBe(true)
    expect(gallery.roomAt(at)?.id).toBe(room)
    expect(roomContaining(at)).toBe(room)
    expect(gallery.floorHeight(at)).toBe(floorY)
    expect(gallery.roomAt([x, 1.6, -22])?.id).toBe('salon')
    expect(gallery.floorHeight([x, 1.6, -22])).toBe(0)
  }
  expect(gallery.contains([8.5, 11, -22])).toBe(false)
  expect(gallery.contains([14, 11, -22])).toBe(true)
  // Through the opening at eye level; at hand height the guard on either side gets there first.
  expect(gallery.placement.findPlacement([8, eye, -22], [2, 0, 0], 0.5, 0.5, [])?.wallId).toBe('salon-upper_east')
  expect(gallery.placement.findPlacement([10, eye, -22], [-2, 0, 0], 0.5, 0.5, [])?.wallId).toBe('lobby-upper_west')
  expect(gallery.wallDistance([8, floorY + 0.8, -22], [2, 0, 0])).toBeCloseTo(3.5 - guard.inset + 0.3, 6)
  expect(gallery.wallDistance([10, floorY + 0.8, -22], [-2, 0, 0])).toBeCloseTo(4 - lobbyBalcony.guard.inset + 0.3, 6)
})
test('works hang from the walk but not through the deck, and the well stays open', () => {
  const slots = gallery.room('salon').slots().filter(slot => slot.wallId.startsWith('salon-upper_'))
  expect(slots).toHaveLength(13)
  for (const {wallId, position: [x, y, z], rotation, width, height} of slots) {
    const dx = Math.sin(rotation)
    const dz = Math.cos(rotation)
    const at: Vec3 = [x + dx, y, z + dz]
    expect(gallery.floorHeight(at)).toBe(floorY)
    expect(gallery.placement.findPlacement(at, [-dx, 0, -dz], width, height, [])).toMatchObject({
      wallId,
      valid: true,
    })
    const below: Vec3 = [at[0], 2, at[2]]
    expect(gallery.placement.findPlacement(below, [-dx, y - 2, -dz], width, height, [])).toBeNull()
    expect(gallery.wallDistance(below, [0, 2, 0])).toBeCloseTo(salonMezzanine.soffitY - 2 + 0.3, 6)
    expect(gallery.wallDistance(at, [0, -3, 0])).toBeCloseTo(y - floorY + 0.3, 6)
  }
  const middle: Vec3 = [14, eye, -24]
  expect(gallery.floorHeight(middle)).toBe(0)
  expect(gallery.wallDistance(middle, [0, -1, 0])).toBe(Infinity)
})
test('a standing player fits through the built arch in both directions and can circle the guarded well', async () => {
  const stone = new MeshBasicMaterial
  const ref = createRef<Group>()
  try {
    await using mounted = await mountPhysics(<group ref={ref}>
      <LobbyBalcony stone={stone} />
      <SalonMezzanine stucco={stone} />
      {gallery.walls.filter(wall => wall === lobbyWall || wall.room === 'salon').map(wall => <WallSurface key={wall.id} wall={wall} />)}
    </group>)
    const {world, rapier} = mounted.physics
    world.step()
    const root = ref.current!
    root.updateMatrixWorld(true)
    const {height, radius} = defaultEgoOptions
    const player = new rapier.Capsule(height / 2 - radius, radius)
    const upright = rapier.RotationOps.identity()
    const walk = (x: number, z: number, dx: number, dz: number) => world.castShape(new Vector3(x, floorY + height / 2 + 0.02, z), upright, new Vector3(dx, 0, dz), player, 0, 1, true)
    for (const z of [-22.8, -22, -21.2]) {
      expect(walk(7, z, 3.5, 0)).toBeNull()
      expect(walk(10.5, z, -3.5, 0)).toBeNull()
    }
    // The soffit over the old window and the Banquet approach finishes the space below both decks.
    const up = new Vector3(0, 1, 0)
    for (const point of [new Vector3(8.9, 0, -22), new Vector3(10, 0, -22), new Vector3(14, 0, -17)]) {
      expect(world.castRay(new rapier.Ray(point, up), floorY, true)?.timeOfImpact).toBeCloseTo(salonMezzanine.plasterY, 5)
      expect(new Raycaster(point, up, 0, floorY).intersectObject(root)[0].point.y).toBeCloseTo(salonMezzanine.plasterY, 5)
    }
    const down = new Vector3(0, -1, 0)
    const floor = (x: number, z: number) => {
      const at = new Vector3(x, eye, z)
      expect(gallery.floorHeight(at.toArray())).toBe(floorY)
      expect(gallery.floorHeight([x, salonMezzanine.plasterY - 0.01, z])).toBe(0)
      expect(world.castRay(new rapier.Ray(at, down), 2, true)?.timeOfImpact).toBeCloseTo(eye - floorY, 5)
      expect(new Raycaster(at, down, 0, 2).intersectObject(root)[0].point.y).toBeCloseTo(floorY, 5)
    }
    for (const x of [7, 8.99, 9, 9.01, 10.5]) {
      floor(x, -22)
    }
    for (const piece of salonMezzanine.pieces) {
      floor(...polygonCentroid(piece))
    }
    for (const x of [10.25, 18.75]) {
      expect(walk(x, -30.75, 0, 13.5)).toBeNull()
    }
    for (const z of [-30.75, -17.25]) {
      expect(walk(10.25, z, 8.5, 0)).toBeNull()
    }
    // Even at the turns the rail is solid for the player, with a clear drop into the room just beyond it.
    for (let i = 1; i < rail.length; i++) {
      const [x, z] = rail[i - 1]
      const dx = rail[i][0] - x
      const dz = rail[i][1] - z
      const length = Math.hypot(dx, dz)
      const inward = new Vector3(-dz / length, 0, dx / length)
      for (const fraction of [0, 0.25, 0.5, 0.75]) {
        const at = new Vector3(x + fraction * dx, floorY + guard.height, z + fraction * dz)
        const behind = at.clone().addScaledVector(inward, -1)
        expect(walk(behind.x, behind.z, inward.x, inward.z)?.time_of_impact).toBeLessThan(0.8)
        const over = at.addScaledVector(inward, 0.4)
        expect(insidePolygon(well, over.x, over.z)).toBe(true)
        expect(world.castRay(new rapier.Ray(over, down), 5, true)).toBeNull()
        expect(new Raycaster(over, down, 0, 5).intersectObject(root)).toHaveLength(0)
      }
    }
  } finally {
    stone.dispose()
  }
})
