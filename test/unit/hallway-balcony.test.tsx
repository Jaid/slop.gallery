import type {Vec3} from '../../src/lib/gallery/types.ts'
import type {Group} from 'three/webgpu'

import {afterAll, beforeAll, describe, expect, test} from 'bun:test'

import {Ray} from '@dimforge/rapier3d-compat'
import {vec3} from 'math'
import {createRef} from 'react'
import {Box3, DoubleSide, Euler, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Raycaster, Texture, Ray as ThreeRay, Vector3} from 'three/webgpu'

import garden from '../../src/components/AntechamberDome/garden/index.ts'
import Vault from '../../src/components/AntechamberDome/Vault.ts'
import ArchitectureMaterials from '../../src/components/Architecture/ArchitectureMaterials.ts'
import WallSurface from '../../src/components/Scene/WallSurface.tsx'
import {stairRoofThickness} from '../../src/components/SolarStairFlight/index.tsx'
import {antechamberStairs, antechamberZ, stairHallCeilingThickness, stairHallHeight, stairHalls, upperStoryRiserCount} from '../../src/lib/gallery/antechamber.ts'
import antechamberDome from '../../src/lib/gallery/antechamberDome.ts'
import {createArchitectureGeometry} from '../../src/lib/gallery/architecture.ts'
import {openingCasingFronts, openingPlinth, wallFace} from '../../src/lib/gallery/architectureDimensions.ts'
import {insidePolygon} from '../../src/lib/gallery/floorPolygons.ts'
import {onFloorRectangle} from '../../src/lib/gallery/floors.ts'
import {hallwayEdges, hallwayFlights, hallwayFloors, hallwayOrigin, hallwayStairBlocks, hallwayStairs, hallwayUpperFloors} from '../../src/lib/gallery/hallway.ts'
import lobby from '../../src/lib/gallery/lobby.ts'
import {balconyEdge, lobbyBalcony, lobbyBalconyRayDistance, onLobbyBalcony} from '../../src/lib/gallery/lobbyBalcony.ts'
import {vaultBays} from '../../src/lib/gallery/lobbyVault.ts'
import {roomContaining} from '../../src/lib/gallery/roomVisibility.ts'
import {middaySun} from '../../src/lib/gallery/sun.ts'
import {wallPosition} from '../../src/lib/placement/wallGeometry.ts'
import HallwayRoom from '../../src/rooms/hallway/components/HallwayRoom/index.tsx'
import LobbyBalcony from '../../src/rooms/lobby/components/LobbyBalcony/index.tsx'
import {litFences} from '../../src/worlds/gallery/activations.ts'
import gallery from '../../src/worlds/gallery/index.ts'
import {mountPhysics} from './helpers/inertPhysics.tsx'

const [doorX, deckY, doorZ] = hallwayOrigin
const {alcove, back, corner: platform, crossing, crossingHead, east, landing, west} = hallwayFloors
const {eastLower, eastUpper} = hallwayStairs
const {chamfer, innerX, innerZ, outerX} = lobbyBalcony
/** the middle of either side walk */
const walkX = (innerX + outerX) / 2
test('both upper flights climb on from the lower passage at the solar flight’s grade, a riser more than it, behind the halls, and come up into rooms above, not inside, them', () => {
  const {west: flight} = hallwayStairs
  expect(flight.end[1]).toBe(antechamberStairs.start[1])
  expect(flight.end[1]).toBe(landing.floorY)
  expect(flight.end[2]).toBe(landing.center[1] - landing.size[1] / 2)
  expect(flight.start[1]).toBe(deckY)
  // A riser more than the solar flight and just as long, which ends on a landing a tread deep at its head instead.
  expect(flight.count).toBe(upperStoryRiserCount - antechamberStairs.count)
  expect(flight.count).toBe(antechamberStairs.count + 1)
  expect(flight.length).toBeCloseTo(antechamberStairs.length, 9)
  expect([flight.entryLanding, flight.exitLanding]).toEqual([0, 0])
  expect(antechamberStairs.entryLanding).toBeCloseTo(antechamberStairs.run, 9)
  expect(antechamberStairs.exitLanding).toBe(0)
  // The east flight climbs as many risers in two halves: east along the lower passage from its floor to a platform in the corner at its east end, and from the platform’s north end, along the outer wall, up into the room over the lunar hall.
  expect(eastLower.count + eastUpper.count).toBe(flight.count)
  expect(eastLower.count).toBe(eastUpper.count)
  expect(eastLower.end[1]).toBe(back.floorY)
  expect(eastLower.end[0]).toBeCloseTo(back.center[0] + back.size[0] / 2, 9)
  expect(eastLower.end[2]).toBeCloseTo(back.center[1], 9)
  expect(eastLower.width).toBeCloseTo(back.size[1], 9)
  expect(eastLower.start[0]).toBeCloseTo(platform.center[0] - platform.size[0] / 2, 9)
  expect(eastLower.start[1]).toBe(platform.floorY)
  expect(platform.center[0] + platform.size[0] / 2).toBeCloseTo(hallwayEdges.east, 9)
  expect(platform.center[1] + platform.size[1] / 2).toBeCloseTo(hallwayEdges.south, 9)
  // longer along the outer wall than the passage is wide
  expect(platform.size[1]).toBeGreaterThan(back.size[1])
  expect(eastUpper.end).toEqual([platform.center[0], platform.floorY, platform.center[1] - platform.size[1] / 2])
  expect(eastUpper.width).toBeCloseTo(platform.size[0], 9)
  expect(eastUpper.start).toEqual([platform.center[0], deckY, east.center[1] + east.size[1] / 2])
  expect(east.center[0] + east.size[0] / 2).toBeCloseTo(eastUpper.start[0] + eastUpper.width / 2, 9)
  for (const stairs of hallwayFlights) {
    expect(stairs.rise).toBeCloseTo(antechamberStairs.rise, 9)
    expect(stairs.run).toBeCloseTo(antechamberStairs.run, 9)
  }
  // The west flight comes up south of the solar hall.
  expect(flight.start[2]).toBeGreaterThanOrEqual(stairHalls.west.center[1] + stairHalls.west.size[1] / 2)
  expect(back.floorY).toBe(landing.floorY)
  for (const hall of [stairHalls.east, stairHalls.west]) {
    const [x, z] = hall.center
    for (const [y, id, floor] of [[1.6, 'antechamber', 0], [deckY + 1.6, 'hallway', deckY]] as const) {
      const point: Vec3 = [x + Math.sign(x) * 1.2, y, z]
      expect(gallery.contains(point)).toBe(true)
      expect(gallery.roomAt(point)?.id).toBe(id)
      expect(roomContaining(point)).toBe(id)
      expect(gallery.floorHeight(point)).toBeCloseTo(floor, 9)
      // The rooms over the halls show on the map’s upper floor over the halls on its base floor.
      expect(gallery.mapFloor(gallery.room(id), point)).toBe(id === 'hallway' ? 'upper' : 'base')
    }
  }
  expect(deckY - east.thickness).toBeGreaterThan(stairHallHeight)
  expect(gallery.mapFloor(gallery.room('hallway'), [doorX, deckY + 0.05, doorZ + 0.01])).toBe('upper')
})
test('the west flight climbs back past the solar flight along the Sienna, its outer wall backing onto the Sienna’s; the solar flight is the Antechamber’s all the way up, and only the landing at the head of the crossing reaches over it', () => {
  const {west: flight} = hallwayStairs
  expect(flight.start[0] + flight.width / 2).toBeCloseTo(hallwayEdges.westFlightEast, 9)
  expect(hallwayEdges.westFlightEast).toBeLessThan(antechamberStairs.start[0] - antechamberStairs.width / 2)
  expect(flight.start[2]).toBeCloseTo(antechamberStairs.end[2], 9)
  expect(flight.end[2]).toBeCloseTo(antechamberStairs.start[2], 9)
  expect(flight.start[0] - flight.width / 2).toBeCloseTo(hallwayEdges.west, 9)
  // Both rooms face the wall they share, each its own side of it, and the Hallway’s runs on from the landing to the north end of the room over the solar hall.
  const sienna = gallery.wall('sienna-east')!
  for (const id of ['landing_west', 'stairs_west_west', 'west']) {
    const wall = gallery.wall(`hallway-${id}`)!
    expect(wall.center[0]).toBeCloseTo(sienna.center[0], 9)
    expect(Math.cos(wall.rotation - sienna.rotation)).toBeCloseTo(-1, 9)
  }
  expect(sienna.center[2] - sienna.width / 2).toBeLessThanOrEqual(doorZ)
  expect(sienna.center[2] + sienna.width / 2).toBeGreaterThan(flight.start[2])
  for (const block of antechamberStairs.blocks) {
    const [x, , z] = block.position
    const on: Vec3 = [x, block.top + 1.6, z]
    expect(gallery.roomAt(on)?.id).toBe('antechamber')
    expect(roomContaining(on)).toBe('antechamber')
    // Even right under its roof.
    expect(gallery.roomAt([x, block.top + antechamberStairs.headroom - 0.1, z])?.id).toBe('antechamber')
    expect(gallery.roomAt([x, deckY + 1.6, z])?.id === 'hallway').toBe(onFloorRectangle(crossingHead, x, z))
  }
  for (const block of flight.blocks) {
    const [x, , z] = block.position
    const on: Vec3 = [x, block.top + 1.6, z]
    expect(gallery.roomAt(on)?.id).toBe('hallway')
    expect(roomContaining(on)).toBe('hallway')
    expect(gallery.floorHeight(on)).toBeCloseTo(block.top, 9)
  }
})
test('the lower passage runs behind the dome at the landing’s height, from the foot of the west flight to the foot of the east flight, and the west flight comes up into a room over the solar hall, which the west arch opens out of', () => {
  for (let x = hallwayEdges.west + 0.3; x < eastLower.end[0]; x += 0.5) {
    const point: Vec3 = [x, landing.floorY + 1.6, back.center[1]]
    expect(gallery.floorHeight(point)).toBeCloseTo(landing.floorY, 9)
    expect(gallery.roomAt(point)?.id).toBe('hallway')
    expect(roomContaining(point)).toBe('hallway')
  }
  const [left, top, right, bottom] = [west.center[0] - west.size[0] / 2, west.center[1] - west.size[1] / 2, west.center[0] + west.size[0] / 2, west.center[1] + west.size[1] / 2]
  for (const [edge, expected] of [[left, hallwayEdges.west], [top, doorZ], [right, hallwayEdges.westInner], [bottom, hallwayStairs.west.start[2]]]) {
    expect(edge).toBeCloseTo(expected, 9)
  }
  // The east arch stands in the middle of the north wall of the room over the lunar hall, and the west arch the same distance in from the inner wall of the room over the solar hall.
  expect(doorX).toBeCloseTo(east.center[0], 9)
  expect(right + doorX).toBeCloseTo(east.size[0] / 2, 9)
  for (let x = left + 0.3; x < right; x += 0.5) {
    for (let z = top + 0.3; z < bottom; z += 0.5) {
      const point: Vec3 = [x, deckY + 1.6, z]
      expect(gallery.floorHeight(point)).toBeCloseTo(deckY, 9)
      expect(roomContaining(point)).toBe('hallway')
    }
  }
  expect(gallery.floorHeight([doorX, deckY + 1.6, east.center[1]])).toBeCloseTo(deckY, 9)
})
test('the east flight’s upper half comes up over the south end of the lunar hall into a room 5 m long, neither its blocks nor its walls reaching down into the hall’s ceiling', () => {
  expect(east.size[1]).toBeCloseTo(5, 9)
  const hall = stairHalls.east
  const hallSouth = hall.center[1] + hall.size[1] / 2
  const roof = stairHallHeight + stairHallCeilingThickness / 2
  expect(eastUpper.start[2]).toBeLessThan(hallSouth)
  expect(eastUpper.end[2]).toBeGreaterThan(hallSouth)
  const over = hallwayStairBlocks(eastUpper).filter(({position: [, , z], size}) => z - size[2] / 2 < hallSouth - 1e-6)
  expect(over.length).toBeGreaterThan(0)
  for (const {position, size, top} of over) {
    expect(position[1] - size[1] / 2).toBeGreaterThanOrEqual(roof - 1e-9)
    expect(position[1] + size[1] / 2).toBeCloseTo(top, 9)
  }
  // Across the flight toward either wall, a ray just under the slab’s top passes under the wall, and one a rise under the treads meets it.
  const material = new MeshBasicMaterial({side: DoubleSide})
  try {
    for (const [name, side] of [['west', -1], ['east', 1]] as const) {
      const wall = gallery.wall(`hallway-stairs_east_upper_${name}`)!
      const geometry = createArchitectureGeometry(wall)
      try {
        const mesh = new Mesh(geometry.surface, material)
        mesh.position.set(...wall.center)
        mesh.rotation.y = wall.rotation
        mesh.updateMatrixWorld(true)
        for (let z = eastUpper.start[2] + 0.05; z < hallSouth; z += 0.1) {
          const across = (y: number) => {
            const ray = new Raycaster(new Vector3(eastUpper.start[0], y, z), new Vector3(side, 0, 0), 0, eastUpper.width)
            return ray.intersectObject(mesh)
          }
          expect(across(roof - 0.005)).toHaveLength(0)
          expect(across(eastUpper.floorAt(eastUpper.start[0], z)! - eastUpper.rise).length).toBeGreaterThan(0)
        }
      } finally {
        geometry.dispose()
      }
    }
  } finally {
    material.dispose()
  }
})
test('the crossing runs west from the north end of the corner platform at its height, right behind the dome, its flight climbing the other half to a landing at a 90° corner, which turns north into the room over the solar hall', () => {
  const {crossing: flight} = hallwayStairs
  expect(crossing.floorY).toBe(platform.floorY)
  expect(crossing.center[0] + crossing.size[0] / 2).toBeCloseTo(platform.center[0] - platform.size[0] / 2, 9)
  expect(crossing.center[1] - crossing.size[1] / 2).toBeCloseTo(platform.center[1] - platform.size[1] / 2, 9)
  expect(crossing.size[1]).toBeCloseTo(flight.width, 9)
  // right behind the dome’s south wall
  const dome = gallery.wall('antechamber-south')!
  expect(crossing.center[1] - crossing.size[1] / 2 - dome.center[2]).toBeCloseTo(2 * wallFace, 1)
  expect(flight.count).toBe(eastUpper.count)
  for (const [point, expected] of [[flight.end, [crossing.center[0] - crossing.size[0] / 2, crossing.floorY, crossing.center[1]]], [flight.start, [crossingHead.center[0] + crossingHead.size[0] / 2, deckY, crossing.center[1]]]] as const) {
    for (const [axis, value] of expected.entries()) {
      expect(point[axis]).toBeCloseTo(value, 9)
    }
  }
  // The landing at its head is as wide as the flight, turns north and opens into the room over the solar hall, its east side in line with the room’s inner wall.
  expect(crossingHead.floorY).toBe(deckY)
  expect(crossingHead.size[0]).toBeCloseTo(flight.width, 9)
  expect(crossingHead.center[1] + crossingHead.size[1] / 2).toBeCloseTo(crossing.center[1] + crossing.size[1] / 2, 9)
  expect(crossingHead.center[1] - crossingHead.size[1] / 2).toBeCloseTo(west.center[1] + west.size[1] / 2, 9)
  expect(crossingHead.center[0] + crossingHead.size[0] / 2).toBeCloseTo(west.center[0] + west.size[0] / 2, 9)
  // Whoever stands on the landing, over the solar flight, is in the Hallway, and under it in the Antechamber.
  const [x, z] = crossingHead.center
  expect(antechamberStairs.floorAt(x, z)).toBeDefined()
  for (const feet of [deckY + 0.02, deckY + 1.6]) {
    expect(gallery.roomAt([x, feet, z])?.id).toBe('hallway')
    expect(gallery.floorHeight([x, feet, z])).toBeCloseTo(deckY, 9)
  }
  expect(roomContaining([x, deckY + 1.6, z])).toBe('hallway')
  expect(gallery.roomAt([x, antechamberStairs.floorAt(x, z)! + 1.6, z])?.id).toBe('antechamber')
  // An alcove 4 m wide and 2.3 m deep opens off the south side of its level run, its east side 1.4 m east of the run’s middle, as high, its back wall within the north walls of the lower passage and the east flight’s lower half, the back of its plaster behind their faces.
  expect(alcove.floorY).toBe(crossing.floorY)
  expect(alcove.center[0] + alcove.size[0] / 2).toBeCloseTo(crossing.center[0] + 1.4, 9)
  expect(alcove.size).toEqual([expect.closeTo(4, 9), expect.closeTo(2.3, 9)])
  // A stretch of the crossing’s south wall stays on either side of it.
  expect(alcove.center[0] - alcove.size[0] / 2).toBeGreaterThan(crossing.center[0] - crossing.size[0] / 2 + 0.5)
  expect(alcove.center[0] + alcove.size[0] / 2).toBeLessThan(crossing.center[0] + crossing.size[0] / 2 - 0.5)
  expect(alcove.center[1] - alcove.size[1] / 2).toBeCloseTo(crossing.center[1] + crossing.size[1] / 2, 9)
  for (const id of ['back_north', 'stairs_east_lower_north']) {
    const wall = gallery.wall(`hallway-${id}`)!
    const alcoveBack = alcove.center[1] + alcove.size[1] / 2
    expect(alcoveBack + wallFace).toBeLessThan(wall.center[2] + wallFace)
    expect(alcoveBack).toBeGreaterThanOrEqual(wall.center[2] - 2 * wallFace - 1e-9)
  }
  expect(roomContaining([alcove.center[0], alcove.floorY + 1.6, alcove.center[1]])).toBe('hallway')
  // Its slab clears the solar flight’s roof.
  const along = antechamberStairs.start[2] - (crossingHead.center[1] + crossingHead.size[1] / 2)
  expect(deckY - crossingHead.thickness).toBeGreaterThan(antechamberStairs.start[1] + antechamberStairs.grade * along + antechamberStairs.headroom + stairRoofThickness / 2)
})
test('both rooms over the halls reach in to the dome, their inner walls back to back with its side walls', () => {
  for (const [side, sign] of [['east', 1], ['west', -1]] as const) {
    const dome = gallery.wall(`antechamber-${side}`)!
    const inner = gallery.wall(`hallway-${side}_inner`)!
    expect(Math.cos(inner.rotation - dome.rotation)).toBeCloseTo(-1, 9)
    expect(sign * (inner.center[0] - dome.center[0])).toBeCloseTo(2 * wallFace, 9)
    expect(inner.center[2] - inner.width / 2).toBeGreaterThanOrEqual(dome.center[2] - dome.width / 2 - 1e-9)
    // The west one runs on past the dome’s corner along the landing at the head of the crossing, no farther than right behind the dome’s south wall.
    expect(inner.center[2] + inner.width / 2).toBeLessThanOrEqual(dome.center[2] + dome.width / 2 + 2 * wallFace + 1e-9)
    const floor = hallwayFloors[side]
    expect(floor.center[0] - sign * floor.size[0] / 2).toBeCloseTo(inner.center[0], 9)
    // Right in front of the inner wall, the room; right behind both walls, the dome.
    expect(roomContaining([inner.center[0] + sign * 0.2, deckY + 1.6, floor.center[1]])).toBe('hallway')
    expect(roomContaining([dome.center[0] - sign * 0.2, deckY + 1.6, floor.center[1]])).toBe('antechamber')
  }
})
test('the Hallway keeps low enough behind the dome that the midday sun still reaches the whole of its windows over it, down to their sills', () => {
  const [sx, sy, sz] = middaySun
  const sun = new Vector3(sx, sy, sz)
  sun.normalize()
  const {headroom} = hallwayFlights[0]
  const solid = (position: Vec3, size: Vec3, [x, y, z]: Vec3 = [0, 0, 0]) => {
    const half = new Vector3(...size)
    half.multiplyScalar(0.5)
    const turn = new Quaternion
    const frame = new Matrix4
    return {
      box: new Box3(half.clone().negate(), half),
      inverse: frame.compose(new Vector3(...position), turn.setFromEuler(new Euler(x, y, z)), new Vector3(1, 1, 1)).invert(),
    }
  }
  const solids = [
    ...Object.values(hallwayFloors).flatMap(({center: [x, z], size: [width, depth], floorY, thickness}) => [solid([x, floorY - thickness / 2, z], [width, thickness, depth]), solid([x, floorY + headroom, z], [width, stairRoofThickness, depth])]),
    ...hallwayFlights.flatMap(flight => {
      const roof = flight.beam(headroom, stairRoofThickness, flight.width)
      return [solid(roof.position, roof.size, roof.rotation), ...flight.blocks.map(({position, size}) => solid(position, size))]
    }),
  ]
  const vault = new Vault(garden)
  garden.build(vault)
  const parts = [vault.plaster, vault.brass, vault.panes].map(patches => patches.finish())
  const position = parts[2].getAttribute('position')
  try {
    let sunward = 0
    for (let i = 0; i < position.count; i++) {
      const origin = new Vector3
      origin.fromBufferAttribute(position, i)
      if (origin.x * sun.x + origin.z * sun.z <= 0) {
        continue
      }
      sunward++
      origin.add(new Vector3(0, antechamberDome.springY, antechamberZ))
      const ray = new ThreeRay(origin, sun)
      expect(solids.some(({box, inverse}) => ray.clone().applyMatrix4(inverse).intersectsBox(box))).toBe(false)
    }
    expect(sunward).toBeGreaterThan(position.count * 0.4)
  } finally {
    for (const part of parts) {
      part.dispose()
    }
  }
})
test('both upper arches cut both walls at the same place and open directly onto the walks, above the downstairs doorway', () => {
  const inward = gallery.wall('lobby-upper_south')!
  expect(inward.center[1]).toBe(deckY)
  expect(inward.center[2]).toBe(doorZ)
  for (const [side, sign] of [['east', 1], ['west', -1]] as const) {
    const outward = gallery.wall(`hallway-north_${side}`)!
    const front = inward.holes!.find(hole => hole.name === `hallway_${side}`)!
    const [behind] = outward.holes!
    expect([outward.center[1], outward.center[2]]).toEqual([deckY, doorZ])
    for (const [wall, hole] of [[inward, front], [outward, behind]] as const) {
      expect(wallPosition(wall, hole.u, deckY, 0)[0]).toBeCloseTo(sign * doorX, 9)
    }
    expect([front.profile, front.width, front.height, front.rise]).toEqual([behind.profile, behind.width, behind.height, behind.rise])
    // Both jambs stand on the deck inside the picture walls, and it runs on for at least 1.5 m in front of the whole arch, well clear of its guard.
    expect(doorX + front.width / 2).toBeLessThan(lobbyBalcony.upperFace)
    const clear = balconyEdge(lobbyBalcony.guard.inset + 0.3)
    for (const across of [-1, 0, 1]) {
      const x = sign * (doorX + across * front.width / 2)
      expect(onLobbyBalcony(x, doorZ - 1.5)).toBe(true)
      expect(insidePolygon(clear, x, doorZ - 1.5)).toBe(false)
    }
    for (const way of [-1, 1]) {
      const point: Vec3 = [sign * doorX, deckY + 1.6, doorZ + way * 0.01]
      expect(gallery.floorHeight(point)).toBeCloseTo(deckY, 9)
      expect(roomContaining(point)).toBe(way > 0 ? 'hallway' : 'lobby')
      expect(gallery.wallDistance(point, [0, 0, -way])).toBeGreaterThan(5)
    }
  }
})
test('the balcony arches carry the Lobby’s marble through both walls, leaving the last tenth of each jamb, plinth and arch in walnut', async () => {
  const materials = new ArchitectureMaterials
  const walls = ['lobby-upper_south', 'hallway-north_east', 'hallway-north_west'].map(id => gallery.wall(id)!)
  const root = createRef<Group>()
  try {
    await using mounted = await mountPhysics(<group ref={root}>
      {walls.map(wall => <WallSurface key={wall.id} lining={materials.lining} material={materials.trim(wall)} surfaceMaterial={materials.surface(wall)} wall={wall} />)}
    </group>)
    mounted.physics.step(1 / 60)
    root.current!.updateMatrixWorld(true)
    const finishAt = (origin: Vector3, direction: Vector3) => {
      const ray = new Raycaster(origin, direction, 0, 2)
      const hits = ray.intersectObject(root.current!)
      expect(hits.length).toBe(1)
      const [hit] = hits
      const {material} = hit.object as Mesh
      return Array.isArray(material) ? material[hit.face!.materialIndex] : material
    }
    for (const x of [-doorX, doorX]) {
      const check = (across: number, height: number, direction: Vector3, front: number) => {
        // Sample both walls, the casing on either side and a millimeter either side of the change in finish.
        const seam = front - 0.1 * (2 * front)
        for (const z of [-front + 0.003, -wallFace / 2, wallFace / 2, seam - 0.001, seam + 0.001, front - 0.003]) {
          const visible = finishAt(new Vector3(x + across, deckY + height, doorZ + z), direction)
          expect(visible.uuid).toBe((z < seam ? materials.lobbyTrim : materials.joinery).uuid)
        }
      }
      for (const side of [-1, 1]) {
        check(0, 0.193, new Vector3(side, 0, 0), openingPlinth.front)
        check(0, 1.895, new Vector3(side, 0, 0), openingCasingFronts.classic)
        check(side * 0.43, 1.6, new Vector3(0, 1, 0), openingCasingFronts.classic)
        // The outside of the arch runs through the opening’s bounding rectangle too, but stays walnut.
        const outside = finishAt(new Vector3(x + side * 0.85, deckY + 3.2, doorZ + 0.15), new Vector3(0, -1, 0))
        expect(outside.uuid).toBe(materials.joinery.uuid)
      }
    }
  } finally {
    materials.dispose()
  }
})
test('each side has a real, front-facing miniature slot in every upper bay, in reach from behind the guard, and the deck hides the bays from aim below', () => {
  const slots = gallery.room('lobby').slots().filter(slot => slot.wallId.startsWith('lobby-upper_'))
  expect(slots).toHaveLength(2 * vaultBays().length)
  for (const slot of slots) {
    const [x, y, z] = slot.position
    expect(slot.width * slot.height).toBeCloseTo(0.75, 2)
    expect(Math.abs(x)).toBeGreaterThan(lobby.width / 2)
    const from: Vec3 = [Math.sign(x) * (innerX + 0.6), y, z]
    expect(gallery.floorHeight(from)).toBeCloseTo(deckY, 9)
    expect(gallery.placement.findPlacement(from, [Math.sign(x), 0, 0], slot.width, slot.height, [])).toMatchObject({
      wallId: slot.wallId,
      valid: true,
      inReach: true,
    })
    // From anywhere on the ground floor below, the slab or the guard is in the way: no placement on the upper wall, and nothing reaches farther than them.
    for (const [across, eye] of [[-2, 1.6], [0, 1.6], [-innerX + 0.5, 1.6], [innerX - 0.5, 1.6], [0, 4]]) {
      const below: Vec3 = [Math.sign(x) * across, eye, z]
      const toward: Vec3 = [x - below[0], y - below[1], z - below[2]]
      const stop = lobbyBalconyRayDistance(below, toward)
      expect(stop).toBeDefined()
      expect(stop!).toBeLessThan(1)
      expect(gallery.placement.findPlacement(below, toward, slot.width, slot.height, [])).toBeNull()
      expect(gallery.wallDistance(below, toward)).toBeCloseTo(stop! * vec3.length(toward) + 0.3, 6)
    }
  }
})
test('the walks push out over the rooms beside the Lobby, where they are still the Lobby’s, up to the shoulders roofing them', () => {
  for (const side of [-1, 1]) {
    for (const z of [lobby.northZ + 1, -12, innerZ - 2]) {
      const point: Vec3 = [side * (outerX - 0.4), deckY + 1.6, z]
      expect(gallery.contains(point)).toBe(true)
      expect(gallery.roomAt(point)?.id).toBe('lobby')
      expect(gallery.floorHeight(point)).toBeCloseTo(deckY, 9)
      // Under the deck, the room beside the Lobby.
      expect(gallery.roomAt([point[0], 2, z])?.id).not.toBe('lobby')
    }
  }
})
test('the Hallway’s lamps showing through both arches stay on in the Lobby', () => {
  for (const lamp of ['east', 'elbow', 'west', 'landing']) {
    expect(litFences('hallway', `hallway-${lamp}`)).toContain('lobby')
  }
})
describe('the Hallway and the balcony as mounted', () => {
  const texture = new Texture
  const material = new MeshBasicMaterial
  let mounted: Awaited<ReturnType<typeof mountPhysics>>
  beforeAll(async () => {
    mounted = await mountPhysics(<><HallwayRoom stone={texture} /><LobbyBalcony stone={material} /></>)
    mounted.physics.step(1 / 60)
  })
  afterAll(async () => {
    await mounted[Symbol.asyncDispose]()
    material.dispose()
    texture.dispose()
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
  test('every tread and level run has its advertised floor height, a collider underfoot and a roof overhead', () => {
    const points: Array<Vec3> = [landing, back, platform, crossing, alcove, crossingHead, east, west].map(({center: [x, z], floorY}) => [x, floorY, z])
    points.push(...hallwayFlights.flatMap(flight => flight.blocks.map(({position: [x, , z], top}): Vec3 => [x, top, z])))
    for (const [x, floor, z] of points) {
      const point: Vec3 = [x, floor + 1.6, z]
      expect(gallery.floorHeight(point)).toBeCloseTo(floor, 7)
      expect(roomContaining(point)).toBe('hallway')
      expect(ray(point, [0, -1, 0], 2)).toBeCloseTo(1.6, 5)
      expect(ray(point, [0, 1, 0], hallwayFlights[0].headroom)).toBeGreaterThan(1.6)
    }
    expect(hallwayUpperFloors).toEqual([crossingHead, east, west])
  })
  test('the deck carries a visitor down both walks to the north wall and along the south walk round the clipped corners, but not across the north end; under it the old floor and doors remain usable', () => {
    for (const side of [-1, 1]) {
      for (const x of [innerX + 0.2, walkX, outerX - 0.2]) {
        for (let z = lobby.northZ + 0.2; z < lobby.southZ; z += 0.5) {
          expect(ray([side * x, deckY + 1.6, z], [0, -1, 0], 2)).toBeCloseTo(1.6, 5)
          expect(gallery.floorHeight([side * x, lobbyBalcony.soffitY - 0.001, z])).toBe(0)
        }
      }
      // In the clipped corner the deck reaches past the bevel, and just inside it, the well opens.
      const corner = innerX - chamfer / 2
      expect(ray([side * (corner + 0.4), deckY + 1.6, innerZ - chamfer / 2 + 0.4], [0, -1, 0], 2)).toBeCloseTo(1.6, 5)
      expect(ray([side * (corner - 0.4), deckY + 1.6, innerZ - chamfer / 2 - 0.4], [0, -1, 0], 3)).toBeUndefined()
      expect(gallery.floorHeight([side * (corner - 0.4), deckY + 1.6, innerZ - chamfer / 2 - 0.4])).toBe(0)
    }
    for (let x = -innerX; x <= innerX; x += 0.5) {
      const z = (innerZ + lobby.southZ) / 2
      expect(ray([x, deckY + 1.6, z], [0, -1, 0], 2)).toBeCloseTo(1.6, 5)
      expect(gallery.floorHeight([x, 1.6, z])).toBe(0)
      // The north end stays open under the rose.
      expect(ray([x * 0.95, deckY + 1.6, lobby.northZ + 0.7], [0, -1, 0], 3)).toBeUndefined()
      expect(gallery.floorHeight([x * 0.95, deckY + 1.6, lobby.northZ + 0.7])).toBe(0)
    }
    // No false mezzanine across the glass floor or the fountain.
    for (const z of [lobby.opening.center[1], gallery.room('lobby').center[1]]) {
      expect(ray([0, deckY + 1.6, z], [0, -1, 0], 3)).toBeUndefined()
      expect(gallery.floorHeight([0, deckY + 1.6, z])).toBe(0)
    }
  })
  test('a solid rail stops visitors on every exposed edge, the clipped corners included, but the air above it is clear', () => {
    const diagonal = Math.SQRT1_2
    for (const [x, z, direction] of [[walkX, -12, [-1, 0, 0]], [-walkX, -12, [1, 0, 0]], [0, (innerZ + lobby.southZ) / 2, [0, 0, -1]], [innerX, innerZ, [-diagonal, 0, -diagonal]], [-innerX, innerZ, [diagonal, 0, -diagonal]]] satisfies Array<[number, number, Vec3]>) {
      expect(ray([x, deckY + 1.04, z], direction, 2)).toBeDefined()
      expect(ray([x, deckY + 1.6, z], direction, 2)).toBeUndefined()
    }
  })
})
