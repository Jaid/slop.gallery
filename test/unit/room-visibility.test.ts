import type {Vec3} from '../../src/lib/gallery/types.ts'
import type {Activation} from '../../src/worlds/gallery/activations.ts'
import type {GalleryRoomId} from '../../src/worlds/gallery/index.ts'
import type {Object3D} from 'three/webgpu'

import {expect, test} from 'bun:test'

import {Box3, Frustum, Group, Matrix4, Mesh, PerspectiveCamera, Vector3} from 'three/webgpu'

import {corridorLanding, corridorPassage, corridorStairs} from '../../src/lib/gallery/corridor.ts'
import {hallwayDoor, hallwayOrigin} from '../../src/lib/gallery/hallway.ts'
import lobbyLayout from '../../src/lib/gallery/lobby.ts'
import {lobbyBalcony, salonArch} from '../../src/lib/gallery/lobbyBalcony.ts'
import {ownerRoom, portals, roomContaining, roomsAt, screenRect, updatePickupRoom, visibleRegions, visibleRooms, whereaboutsAt} from '../../src/lib/gallery/roomVisibility.ts'
import {siennaVestibule} from '../../src/lib/gallery/sienna.ts'
import {openingTop, wallPosition} from '../../src/lib/placement/wallGeometry.ts'
import activations, {enabledRooms, litFences} from '../../src/worlds/gallery/activations.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'
import {openings} from '../../src/worlds/gallery/relations.ts'
import {rooms} from './fixtures/gallery.ts'

const viewProjection = (position: Vec3, target: Vec3) => {
  const camera = new PerspectiveCamera(62, 16 / 9, 0.05, 90)
  camera.position.set(...position)
  camera.lookAt(...target)
  camera.updateMatrixWorld()
  const matrix = new Matrix4
  return matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
}
const view = (position: Vec3, target: Vec3) => {
  const frustum = new Frustum
  return frustum.setFromProjectionMatrix(viewProjection(position, target))
}
test('looking down into the Lobby floor still shows either upper doorway’s reflection, without opening a portal through the downstairs wall', () => {
  const [x, y, z] = hallwayOrigin
  const pair = portals.filter(portal => portal.rooms.includes('lobby') && portal.rooms.includes('hallway'))
  const doorways = pair.filter(portal => !portal.reflectionOnly).map(portal => portal.box)
  const reflections = pair.filter(portal => portal.reflectionOnly).map(portal => portal.box)
  expect(doorways).toHaveLength(2)
  expect(reflections).toHaveLength(2)
  for (const [index, side] of [1, -1].entries()) {
    const doorway = doorways[index]
    const reflection = reflections[index]
    expect(Math.sign(doorway.getCenter(new Vector3).x)).toBe(side)
    expect(doorway.min.y).toBeCloseTo(y, 9)
    expect(reflection.max.y).toBeCloseTo(-y, 9)
    expect(reflection.min.y).toBeCloseTo(-y - hallwayDoor.height, 9)
    const matrix = viewProjection([0, 1.65, 1], [side * x, -y - 1.4, z])
    expect(screenRect(doorway, matrix)).toBeUndefined()
    expect(screenRect(reflection, matrix)).toBeDefined()
    expect(visibleRegions(['lobby'], matrix).has('hallway')).toBe(true)
  }
})
test('the Salon arch shows both ways above the glass and mirrors below it', () => {
  const {floorY} = lobbyBalcony
  const pair = portals.filter(portal => portal.rooms.includes('lobby') && portal.rooms.includes('salon'))
  const door = pair.find(({box}) => box.min.y === floorY)!
  const mirror = pair.find(({box}) => box.max.y === -floorY)!
  expect(door.box.getCenter(new Vector3).toArray()).toEqual([9, floorY + salonArch.height / 2, -22])
  expect(mirror.reflectionOnly).toBe(true)
  expect(mirror.box.min.y).toBe(-floorY - salonArch.height)
  for (const [from, to, x] of [['lobby', 'salon', 8], ['salon', 'lobby', 10]] as const) {
    const at: Vec3 = [x, floorY + 1.6, -22]
    expect(visibleRegions([from], viewProjection(at, [9, at[1], -22])).has(to)).toBe(true)
  }
  expect(litFences('lobby', 'lobby-chandelier_north')).toContain('salon')
})
test('every room contains its own center', () => {
  for (const room of rooms) {
    expect(roomContaining([room.center[0], room.floorY + 1.6, room.center[1]])).toBe(room.id)
  }
})
test('every room is reachable through its portals', () => {
  const linked = new Set(portals.flatMap(portal => portal.rooms))
  expect(rooms.filter(room => !linked.has(room.id))).toEqual([])
})
test('the fences only keep rooms enabled that the rooms they lie in can reach through up to three openings', () => {
  const neighbours = new Map<string, Set<string>>
  for (const {rooms: pair} of portals) {
    for (const [from, to] of [pair, [pair[1], pair[0]]] as const) {
      neighbours.set(from, (neighbours.get(from) ?? new Set).add(to))
    }
  }
  const withinThree = (start: string) => {
    const seen = new Set([start])
    let frontier = [start]
    for (let depth = 0; depth < 3; depth++) {
      frontier = frontier.flatMap(room => [...neighbours.get(room) ?? []]).filter(room => !seen.has(room) && seen.add(room))
    }
    return seen
  }
  for (const [fence, {rooms: enabled = []}] of Object.entries<Activation>(activations)) {
    // A room’s fence lies in the room, and a part of a room in the room around it.
    const within = slopGallery.rooms.filter(room => slopGallery.fencesIn(room.id).includes(fence)).map(room => room.id)
    expect(`${fence} lies in ${within.length} rooms`).toBe(`${fence} lies in 1 rooms`)
    const reachable = withinThree(within[0])
    for (const other of enabled) {
      expect(`${fence} keeps ${reachable.has(other) ? '' : 'unreachable '}${other === within[0] ? 'its own ' : ''}${other}`).toBe(`${fence} keeps ${other}`)
    }
  }
  // The Forge’s doorway leads into the Bastion and its glass wall looks into the Lobby, which both keep it enabled first, and it them.
  expect(activations.forge.rooms.slice(0, 2).toSorted()).toEqual(['bastion', 'lobby'])
  expect(activations.bastion.rooms).toContain('forge' as never)
  expect(activations.lobby.rooms).toContain('forge' as never)
  for (const part of ['lobby-north', 'lobby-middle', 'lobby-south']) {
    expect(enabledRooms(['lobby', part])).not.toContain('moonfall')
  }
})
test('a room shows the rooms behind the openings in view', () => {
  // From the Vesper through both side doors of the Lobby into the Banquet, through the Lobby’s glass wall into the Salon and, as far as the outlines of the openings in view tell, through the Antechamber onto the stairway down to Moonfall, though the arch into the lunar hall hides it, but no further.
  const vesper = visibleRooms('vesper', view([-14, 1.6, 3], [14, 1.6, 3]))
  expect(['banquet', 'salon', 'moonfall'].filter(room => vesper.has(room as never))).toEqual(['banquet', 'salon', 'moonfall'])
  expect(['exhibition', 'lodge', 'corridor'].filter(room => vesper.has(room as never))).toEqual([])
  // The Salon’s glass wall shows the Lobby extension, and the Lobby’s shows the Salon.
  expect(visibleRooms('salon', view([16, 1.6, -20], [0, 1.6, -20])).has('lobby')).toBe(true)
  expect(visibleRooms('lobby', view([0, 1.6, -28], [8, 1.6, -24])).has('salon')).toBe(true)
  // And so do the Forge’s and the Lobby’s across from them.
  expect(visibleRooms('forge', view([-16, 1.6, -20], [0, 1.6, -20])).has('lobby')).toBe(true)
  expect(visibleRooms('lobby', view([0, 1.6, -28], [-8, 1.6, -24])).has('forge')).toBe(true)
  // Facing the blank west wall of the Vesper.
  expect([...visibleRooms('vesper', view([-14, 1.6, 0], [-20, 1.6, 0]))]).toEqual(['vesper'])
  // The north wall shared with the Forge is closed.
  expect([...visibleRooms('vesper', view([-14, 1.6, -12], [-14, 1.6, -24]))]).toEqual(['vesper'])
  // Facing south down the Lobby, the Oculus’ north arch into the Bastion lies behind the camera.
  const lobby = visibleRooms('lobby', view([0, 1.6, -28], [0, 1.6, 8]))
  expect(lobby.has('bastion')).toBe(false)
  expect(lobby.has('lodge')).toBe(false)
  expect(lobby.has('antechamber')).toBe(true)
  // The openings line up from here, but the arch occludes the stairway. The Lobby keeps Moonfall disabled even when the portal test admits it.
  const reported: Vec3 = [-2.321, 1.62, 5.655]
  expect(visibleRegions(['lobby'], viewProjection(reported, [5.248, 0.815, 13.195])).has('moonfall')).toBe(true)
  expect(whereaboutsAt(reported)).toEqual(['lobby', 'lobby-south'])
  expect(enabledRooms(whereaboutsAt(reported))).not.toContain('moonfall')
})
test('a camera is in the rooms around it and in every other fence holding it, which keep rooms enabled together', () => {
  const lobby = activations.lobby.rooms
  const middle = whereaboutsAt([0, 4, -12])
  expect(middle).toEqual(['lobby', 'lobby-middle'])
  expect(enabledRooms(middle)).toEqual(lobby)
  // In the doorway between the Vesper and the Lobby, which neither room’s air takes in alone, it is in both rooms and in the part of the Lobby the doorway opens into.
  const doorway = whereaboutsAt([-lobbyLayout.width / 2, 1.6, lobbyLayout.sideDoorZ])
  expect(doorway).toEqual(['lobby', 'vesper', 'lobby-south'])
  expect(enabledRooms(doorway)).toEqual([...new Set<GalleryRoomId>(Iterator.concat(lobby, activations.vesper.rooms))])
  // Given the rooms, it takes them as they are.
  expect(whereaboutsAt([0, 1.6, 0], ['vesper'])).toEqual(['vesper', 'lobby-south'])
  expect(whereaboutsAt([-14, 1.6, 0])).toEqual(['vesper'])
  expect(whereaboutsAt([500, 1.6, 500])).toEqual([])
})
/** the owner room of the object, by its ancestors like RoomCulling’s traversal */
const ownerOf = (object: Object3D): GalleryRoomId | undefined => ownerRoom(object, object.parent ? ownerOf(object.parent) : undefined)
test('a mesh belongs to the room that names itself its owner nearest above it, wherever its bounds reach', () => {
  const lobby = new Group
  lobby.userData.room = 'lobby'
  const vault = new Mesh
  lobby.add(vault)
  // The Lobby’s vault reaches over the Forge, and yet it is the Lobby’s alone.
  expect(ownerOf(vault)).toBe('lobby')
  const wall = new Group
  wall.userData.room = 'forge'
  const wallMesh = new Mesh
  lobby.add(wall)
  wall.add(wallMesh)
  expect(ownerOf(wallMesh)).toBe('forge')
  expect(ownerOf(new Mesh)).toBeUndefined()
  // Knottingham’s rooms are no rooms of the gallery, and neither are its fences that are no room’s.
  const arena = new Group
  arena.userData.room = 'arena'
  lobby.add(arena)
  expect(ownerOf(arena)).toBeUndefined()
  const part = new Group
  part.userData.room = 'lobby-south'
  lobby.add(part)
  expect(ownerOf(part)).toBeUndefined()
})
test('a pickup belongs to the room it is in and keeps it in passages', () => {
  const lobby = new Group
  lobby.userData.room = 'lobby'
  const pickup = new Group
  pickup.userData.pickup = true
  const mesh = new Mesh
  lobby.add(pickup)
  pickup.add(mesh)
  const carry = (position: Vec3) => {
    pickup.position.set(...position)
    lobby.updateMatrixWorld()
    updatePickupRoom(pickup)
    return ownerOf(mesh)
  }
  expect(carry([-14, 1.6, 0])).toBe('vesper')
  // In the doorway between the Vesper and the Lobby, which neither room’s air takes in alone.
  expect(roomContaining([-8, 1.6, lobbyLayout.sideDoorZ])).toBeUndefined()
  expect(carry([-8, 1.6, lobbyLayout.sideDoorZ])).toBe('vesper')
  expect(carry([0, 1.6, -6])).toBe('lobby')
  expect(carry([-8, 1.6, lobbyLayout.sideDoorZ])).toBe('lobby')
  // Outside of every room, a pickup that never had one stays without.
  const lost = new Group
  lost.userData.pickup = true
  lost.position.set(500, 1.6, 500)
  lost.updateMatrixWorld()
  updatePickupRoom(lost)
  expect(ownerOf(lost)).toBeUndefined()
})
test('the Corridor’s stair flight and its head tread belong to the Corridor, and the landing’s boards and the vestibule beyond to the Sienna', () => {
  const head = new Vector3(...corridorStairs.start)
  const {x, y, z} = head.clone().lerp(new Vector3(...corridorStairs.end), 0.5)
  expect(roomContaining([x, y + 1.6, z])).toBe('corridor')
  // The front half of the head tread, out of reach of the boards’ chunks, from where the Vesper lies beyond sight.
  const [hx, hz] = corridorStairs.heading
  const tread: Vec3 = [head.x - hx * corridorStairs.run / 4, head.y + 1.6, head.z - hz * corridorStairs.run / 4]
  expect(roomsAt(tread)).toEqual(['corridor'])
  const [landingX, landingZ] = corridorLanding.path[1]
  expect(roomsAt([landingX, 1.6, landingZ])).toEqual(['sienna'])
  expect(roomContaining([siennaVestibule.center[0], 1.6, siennaVestibule.center[1]])).toBe('sienna')
  // Flying at the hall’s south end, where the flight turns off onto the diagonal, with the vestibule’s arch out of view.
  const [hallX, hallZ] = corridorPassage.path.at(-2)!
  expect(roomsAt([hallX, corridorPassage.floorY + 1.6, hallZ])).toEqual(['corridor'])
})
test('the Sienna’s arches by its corners show where they lead, both ways', () => {
  const vesperArch = slopGallery.walls.find(wall => wall.id === 'sienna-north')!
  const [archX, , archZ] = wallPosition(vesperArch, vesperArch.holes![0].u, 1.6, 0)
  expect(visibleRegions(['vesper'], viewProjection([archX, 1.6, archZ - 3], [archX, 1.6, archZ + 6])).has('sienna')).toBe(true)
  expect(visibleRegions(['sienna'], viewProjection([archX, 1.6, archZ + 3], [archX, 1.6, archZ - 6])).has('vesper')).toBe(true)
  const [vestibuleX, vestibuleZ] = siennaVestibule.center
  const [landingX] = corridorLanding.path[1]
  expect(visibleRegions(['sienna'], viewProjection([vestibuleX, 1.6, vestibuleZ], [landingX, 1.6, vestibuleZ])).has('corridor')).toBe(true)
  // From the landing’s boards down the flight, and from its head back up into the vestibule.
  const [headX, , headZ] = corridorStairs.start
  const [hx, hz] = corridorStairs.heading
  expect(visibleRegions(['sienna'], viewProjection([landingX, 1.6, vestibuleZ], [headX + hx * 6, -1, headZ + hz * 6])).has('corridor')).toBe(true)
  expect(visibleRegions(['corridor'], viewProjection([headX - hx * 0.1, 1.6, headZ - hz * 0.1], [vestibuleX, 1.6, vestibuleZ])).has('sienna')).toBe(true)
})
test('a camera stands in the rooms around it', () => {
  expect(roomsAt([-14, 1.6, 0])).toEqual(['vesper'])
  expect(roomsAt([500, 1.6, 500])).toEqual([])
})
test('rooms behind openings only show through them', () => {
  const position: Vec3 = [-14, 1.6, lobbyLayout.sideDoorZ]
  const target: Vec3 = [14, 1.6, lobbyLayout.sideDoorZ]
  const regions = visibleRegions(roomsAt(position), viewProjection(position, target))
  // Through the Lobby’s side doors into the Banquet, but not to the Salon and Antechamber, whose openings lie outside the door the Vesper looks through.
  const coarse = visibleRooms('vesper', view(position, target))
  expect(regions.keys().filter(room => !coarse.has(room)).toArray()).toEqual([])
  expect(regions.has('banquet')).toBe(true)
  expect(regions.has('salon')).toBe(false)
  const [left, bottom, right, top] = regions.get('lobby')![0]
  // The door into the Lobby covers only part of the screen.
  expect((right - left) * (top - bottom)).toBeLessThan(4)
  expect(visibleRegions(['vesper'], viewProjection([-14, 1.6, 0], [-20, 1.6, 0])).keys().toArray()).toEqual(['vesper'])
})
test('a camera in a room’s threshold beyond one of its openings sees through it', () => {
  // The Lodge owns half of the doorway passage to the Corridor, 1.6 m past its bay’s back wall; from its far end, looking up the passage, the Corridor once showed nothing but the sky.
  const dumped: Vec3 = [-24.638, -3.38, -43.796]
  expect(roomsAt(dumped)).toEqual(['lodge'])
  expect(visibleRegions(['lodge'], viewProjection(dumped, [-25.116, -3.7, -48.335])).has('corridor')).toBe(true)
  for (const {rooms: pair, holes} of openings) {
    for (const [wallId, name] of holes) {
      const wall = slopGallery.walls.find(value => value.id === wallId)!
      const hole = wall.holes!.find(value => value.name === name)!
      const other = pair.find(room => room !== wall.room)!
      const bottom = hole.bottom ?? 0
      const y = wall.center[1] + bottom + Math.min(1.6, (openingTop(hole, hole.u) - bottom) / 2)
      for (let step = 1; step <= 30; step++) {
        const depth = step / 10
        const position = wallPosition(wall, hole.u, y, -depth)
        if (roomsAt(position).join() !== wall.room) {
          continue
        }
        const sees = visibleRegions([wall.room as GalleryRoomId], viewProjection(position, wallPosition(wall, hole.u, y, -depth - 5))).has(other)
        expect(`${wallId} ${name} ${depth} m behind: ${sees ? 'sees' : 'misses'} ${other}`).toBe(`${wallId} ${name} ${depth} m behind: sees ${other}`)
      }
    }
  }
})
test('of a box reaching behind the camera, only the part in front of it shows', () => {
  const matrix = viewProjection([0, 1.6, 0], [10, 1.6, 0])
  // Overhead, from behind the camera to in front of it, like a skylight, but far above the view.
  expect(screenRect(new Box3(new Vector3(-3, 7.5, -3), new Vector3(3, 9.75, 3)), matrix)).toBeUndefined()
  // Around the camera, like a doorway it stands in.
  expect(screenRect(new Box3(new Vector3(-1, 0, -1), new Vector3(1, 3, 1)), matrix)).toEqual([-1, -1, 1, 1])
  // To the left, from behind the camera to 3 m in front of it, it only reaches in from the left edge.
  const [left, bottom, right, top] = screenRect(new Box3(new Vector3(-2, 1, -4), new Vector3(3, 2, -3)), matrix)!
  expect([left, bottom, top]).toEqual([-1, -1, 1])
  expect(right).toBeLessThan(-0.9)
})
test('the Forge–Bastion threshold stays visible at the reported camera pose', () => {
  const camera = new PerspectiveCamera(62, 16 / 9, 0.1, 1000)
  camera.position.set(-16.963, 1.62, -35.459)
  camera.rotation.set(-0.0472, 1.6118, 0, 'YXZ')
  camera.updateMatrixWorld()
  const matrix = new Matrix4
  matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  const from = roomsAt(camera.position.toArray())
  expect(from).toEqual(['forge'])
  expect(visibleRegions(from, matrix).get('bastion')).toContainEqual([-1, -1, 1, 1])
})
test('portal boxes contain the entire opening, including the bulge of curved walls', () => {
  for (const [index, {holes}] of openings.entries()) {
    const {box} = portals[index]
    for (const [wallId, name] of holes) {
      const wall = slopGallery.walls.find(value => value.id === wallId)!
      const hole = wall.holes!.find(value => value.name === name)!
      for (let step = 0; step <= 100; step++) {
        const u = hole.u + hole.width * (step / 100 - 0.5)
        // Both faces of the portal’s 0.8 m padding, and the wall itself, at the sill and crown heights.
        for (const offset of [-0.8, 0, 0.8]) {
          for (const height of [hole.bottom ?? 0, openingTop(hole, hole.u)]) {
            const position = new Vector3(...wallPosition(wall, u, wall.center[1] + height, offset))
            expect(box.distanceToPoint(position), `${wallId}/${name} at ${u}, offset ${offset}`).toBeLessThan(1e-9)
          }
        }
      }
    }
  }
})
test('crossing the Forge–Bastion threshold keeps both rooms visible in either direction', () => {
  // Sweep across the strip between the rooms, across the doorway and at crouching, standing and flying eye heights.
  for (let step = 0; step <= 24; step++) {
    for (const z of [-36.5, -35, -33.5]) {
      for (const y of [0.6, 1.62, 2.2]) {
        const position: Vec3 = [-17.2 + step * 0.025, y, z]
        const from = roomsAt(position)
        expect(from.length).toBeGreaterThan(0)
        for (const direction of [-1, 1]) {
          const regions = visibleRegions(from, viewProjection(position, [position[0] + direction, y, z]))
          for (const room of ['forge', 'bastion'] as const) {
            expect(regions.get(room), `${position.join(', ')} facing ${direction}: ${room}`).toContainEqual([-1, -1, 1, 1])
          }
        }
      }
    }
  }
})
