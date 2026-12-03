import {afterAll, describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import EgoMotor, {defaultEgoOptions} from 'ego-player/motor'
import {Mesh, MeshBasicMaterial, Quaternion, Raycaster, Vector3} from 'three/webgpu'

import {colliderGeometry, createArchitectureGeometry} from '../../src/lib/gallery/architecture.ts'
import {corridorPassage, corridorUnlined} from '../../src/lib/gallery/corridor.ts'
import corridorHall, {corridorHallWindow} from '../../src/lib/gallery/corridorHall.ts'
import CorridorHallGeometry from '../../src/lib/gallery/CorridorHallGeometry.ts'
import lodge, {lodgeWindow, lodgeWindowFloor} from '../../src/lib/gallery/lodge.ts'
import LodgeWindowGeometry from '../../src/lib/gallery/LodgeWindowGeometry.ts'
import TimberGeometry from '../../src/lib/gallery/passages/TimberGeometry.ts'
import PlayerSession from '../../src/lib/gallery/PlayerSession.ts'
import {placementIssue, wallPosition} from '../../src/lib/placement/wallGeometry.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'
import walls, {floorHeight, galleryPlacement, insideGallery, roomAt} from './fixtures/gallery.ts'
import samplePortraits from './fixtures/portraits.ts'

await RAPIER.init()
const material = new MeshBasicMaterial
const timber = TimberGeometry.passage(corridorPassage, [], corridorUnlined)
const hall = new CorridorHallGeometry
const recess = new LodgeWindowGeometry
const architecture = walls.filter(wall => wall.id === 'lodge-west' || wall.id.startsWith('corridor-wall_')).map(wall => ({
  wall,
  geometry: createArchitectureGeometry(wall),
}))
const casing = new Mesh(hall.timber, material)
const opaque = [timber.shell, timber.ribs, hall.boarding, recess.lining, recess.frame].map(geometry => new Mesh(geometry, material))
opaque.push(casing)
for (const {wall, geometry} of architecture) {
  for (const part of [geometry.surface, ...geometry.trim]) {
    const mesh = new Mesh(part, material)
    mesh.position.set(...wall.center)
    mesh.rotation.y = wall.rotation
    mesh.updateMatrixWorld(true)
    opaque.push(mesh)
  }
}
afterAll(() => {
  material.dispose()
  timber.dispose()
  hall.dispose()
  recess.dispose()
  for (const {geometry} of architecture) {
    geometry.dispose()
  }
})
describe('Lodge through-window', () => {
  test('opens into the middle of a bay of the Corridor’s hall, framed by the casing on its wall and by nothing else', () => {
    const [north, south] = corridorHall.bays[corridorHall.windowBay]
    expect((north + south) / 2).toBeCloseTo(lodgeWindow.z, 9)
    // The posts of the frames on either side of the bay stand clear of the casing.
    const casingHalf = (corridorHallWindow.z[1] - corridorHallWindow.z[0]) / 2 + corridorHall.windowCasing.width + 0.04
    expect(lodgeWindow.z - casingHalf).toBeGreaterThan(north + corridorHall.plinth.width / 2 + 0.3)
    expect(lodgeWindow.z + casingHalf).toBeLessThan(south - corridorHall.plinth.width / 2 - 0.3)
    // From the middle of the hall, the whole opening is clear up to the glass.
    for (const height of [0.04, 0.5, 0.96]) {
      for (const across of [-0.48, 0, 0.48]) {
        const origin = new Vector3(corridorHall.centerX, lodgeWindow.bottom + (lodgeWindow.top - lodgeWindow.bottom) * height, lodgeWindow.z + lodgeWindow.width * across)
        const ray = new Raycaster(origin, new Vector3(1, 0, 0), 0, lodgeWindow.tunnelX - corridorHall.centerX)
        expect(ray.intersectObjects(opaque, false)).toHaveLength(0)
      }
    }
    // Just past the glass’ edges, the casing covers the lining, its face standing out of the wall.
    const middle = (lodgeWindow.bottom + lodgeWindow.top) / 2
    for (const [y, z] of [[middle, lodgeWindow.z - lodgeWindow.width / 2 - 0.03], [middle, lodgeWindow.z + lodgeWindow.width / 2 + 0.03], [lodgeWindow.top + 0.03, lodgeWindow.z], [lodgeWindow.bottom - 0.03, lodgeWindow.z]]) {
      const ray = new Raycaster(new Vector3(corridorHall.centerX, y, z), new Vector3(1, 0, 0), 0, lodge.timberWidth)
      const [hit] = ray.intersectObjects(opaque, false)
      expect(hit.object).toBe(casing)
      expect(hit.point.x).toBeLessThan(corridorHall.centerX + corridorHall.faceX - 0.02)
    }
  })
  test('a recess position restores crouched without waiting for physics broad-phase initialization', () => {
    const session = new PlayerSession(slopGallery)
    session.restore({
      position: [(lodgeWindow.roomX + lodgeWindow.tunnelX) / 2, lodgeWindow.bottom + 0.02, lodgeWindow.z],
      yaw: 0,
      pitch: 0,
    })
    const saved = session.snapshot()
    const world = new RAPIER.World({
      x: 0,
      y: -9.81,
      z: 0,
    })
    for (const mesh of opaque) {
      world.createCollider(RAPIER.ColliderDesc.trimesh(...colliderGeometry(mesh.geometry)).setTranslation(mesh.position.x, mesh.position.y, mesh.position.z).setRotation(mesh.quaternion))
    }
    world.createCollider(RAPIER.ColliderDesc.trimesh(...colliderGeometry(recess.glass)))
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(...saved.position))
    const collider = world.createCollider(RAPIER.ColliderDesc.capsule(0.5, 0.3).setTranslation(0, 0.8, 0), body)
    const motor = new EgoMotor(RAPIER, world, body, collider)
    try {
      motor.teleport(saved.position, slopGallery.spawn.position)
      expect(motor.crouching).toBe(true)
      expect(body.translation().x).toBeCloseTo(saved.position[0], 5)
      expect(collider.halfHeight()).toBeCloseTo(defaultEgoOptions.crouchHeight / 2 - defaultEgoOptions.radius)
      for (let i = 0; i < 60; i++) {
        motor.step(1 / 60, {}, new Quaternion, false)
        world.step()
      }
      expect(motor.crouching).toBe(true)
      expect(motor.grounded).toBe(true)
      expect(body.translation().y).toBeCloseTo(saved.position[1], 2)
      expect(body.translation().y + defaultEgoOptions.crouchEyeHeight).toBeLessThan(lodgeWindow.top)
    } finally {
      motor.dispose()
      world.free()
    }
  })
  test('no glass or frame projects past the face of the Corridor’s wall, and the lining ends inside the casing’s back', () => {
    const face = corridorHall.centerX + corridorHall.faceX
    for (const geometry of [recess.glass, recess.frame]) {
      const positions = geometry.getAttribute('position')
      for (let i = 0; i < positions.count; i++) {
        expect(positions.getX(i)).toBeGreaterThan(face)
      }
    }
    recess.lining.computeBoundingBox()
    expect(recess.lining.boundingBox!.min.x).toBeLessThan(face)
    expect(recess.lining.boundingBox!.min.x).toBeGreaterThan(face - corridorHall.windowCasing.proud)
  })
  test('a crouching player can explore the recess, stop at the glass and back out', () => {
    const world = new RAPIER.World({
      x: 0,
      y: -9.81,
      z: 0,
    })
    world.timestep = 1 / 60
    for (const mesh of opaque) {
      world.createCollider(RAPIER.ColliderDesc.trimesh(...colliderGeometry(mesh.geometry)).setTranslation(mesh.position.x, mesh.position.y, mesh.position.z).setRotation(mesh.quaternion))
    }
    world.createCollider(RAPIER.ColliderDesc.trimesh(...colliderGeometry(recess.glass)))
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(lodgeWindow.roomX - 0.35, lodgeWindow.bottom + 0.02, lodgeWindow.z))
    const collider = world.createCollider(RAPIER.ColliderDesc.capsule(0.5, 0.3).setTranslation(0, 0.8, 0), body)
    const motor = new EgoMotor(RAPIER, world, body, collider)
    const facing = new Quaternion
    facing.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2)
    try {
      for (let i = 0; i < 180; i++) {
        motor.step(world.timestep, {
          crouch: true,
          forward: true,
        }, facing)
        world.step()
      }
      expect(motor.crouching).toBe(true)
      expect(motor.grounded).toBe(true)
      expect(body.translation().y).toBeCloseTo(lodgeWindow.bottom + 0.02, 2)
      expect(body.translation().x).toBeCloseTo(lodgeWindow.tunnelX + lodgeWindow.glassThickness + 0.32, 2)
      const stoppedX = body.translation().x
      motor.step(world.timestep, {}, facing)
      world.step()
      expect(motor.crouching).toBe(true)
      for (let i = 0; i < 60; i++) {
        motor.step(world.timestep, {
          crouch: true,
          backward: true,
        }, facing)
        world.step()
      }
      expect(body.translation().x).toBeGreaterThan(stoppedX + 0.3)
      expect(motor.grounded).toBe(true)
    } finally {
      motor.dispose()
      world.free()
    }
  })
  test('cuts through both walls and the hall’s casing', () => {
    for (const height of [0.12, 0.5, 0.88]) {
      for (const across of [-0.42, 0, 0.42]) {
        const y = lodgeWindow.bottom + (lodgeWindow.top - lodgeWindow.bottom) * height
        const z = lodgeWindow.z + lodgeWindow.width * across
        const ray = new Raycaster(new Vector3(lodgeWindow.roomX + 0.5, y, z), new Vector3(-1, 0, 0), 0, lodgeWindow.roomX - lodgeWindow.tunnelX + 0.55)
        expect(ray.intersectObjects(opaque, false)).toHaveLength(0)
      }
    }
  })
  test('has one glass pane at the tunnel end, with matching collision in both directions', () => {
    const world = new RAPIER.World({
      x: 0,
      y: 0,
      z: 0,
    })
    const glass = new Mesh(recess.glass, material)
    try {
      for (const mesh of opaque) {
        world.createCollider(RAPIER.ColliderDesc.trimesh(...colliderGeometry(mesh.geometry)).setTranslation(mesh.position.x, mesh.position.y, mesh.position.z).setRotation(mesh.quaternion))
      }
      world.createCollider(RAPIER.ColliderDesc.trimesh(...colliderGeometry(recess.glass)))
      world.step()
      for (const side of [-1, 1]) {
        const origin = new Vector3(side < 0 ? lodgeWindow.roomX + 0.5 : lodgeWindow.tunnelX - 0.5, (lodgeWindow.bottom + lodgeWindow.top) / 2, lodgeWindow.z)
        const direction = new Vector3(side, 0, 0)
        const glassRay = new Raycaster(origin, direction)
        const hit = glassRay.intersectObjects([...opaque, glass], false)[0]
        expect(hit.object).toBe(glass)
        expect(hit.point.x).toBeCloseTo(lodgeWindow.tunnelX + (side < 0 ? lodgeWindow.glassThickness : 0), 5)
        expect(world.castRay(new RAPIER.Ray(origin, direction), 10, true)!.timeOfImpact).toBeCloseTo(hit.distance, 5)
        expect(galleryPlacement.findPlacement(origin.toArray(), direction.toArray(), 1, 1, [])).toMatchObject({
          valid: false,
          reason: 'window',
        })
      }
    } finally {
      world.free()
    }
  })
  test('the four wood reveals close the cavity without duplicate faces at the room wall', () => {
    const x = (lodgeWindow.roomX + lodgeWindow.tunnelX) / 2
    const y = (lodgeWindow.bottom + lodgeWindow.top) / 2
    for (const direction of [new Vector3(0, 1, 0), new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(0, 0, -1)]) {
      const revealRay = new Raycaster(new Vector3(x, y, lodgeWindow.z), direction, 0, 2)
      const hits = revealRay.intersectObjects(opaque, false)
      expect(hits.length).toBeGreaterThan(0)
      expect(hits.filter(hit => Math.abs(hit.distance - hits[0].distance) < 0.0001)).toHaveLength(1)
    }
    expect(lodgeWindowFloor(x, lodgeWindow.z)).toBe(lodgeWindow.bottom)
    const point: [number, number, number] = [x, lodgeWindow.bottom + 0.2, lodgeWindow.z]
    expect(floorHeight(point)).toBe(lodgeWindow.bottom)
    expect(insideGallery(point)).toBe(true)
    expect(roomAt(point)).toBe('lodge')
  })
  test('rejects artwork overlapping the rectangular opening', () => {
    const wall = walls.find(value => value.id === 'lodge-west')!
    const portrait = {
      ...samplePortraits[0],
      wallId: wall.id,
      rotation: wall.rotation,
      width: 1,
      height: 0.8,
      position: wallPosition(wall, lodge.center[1] - lodgeWindow.z, (lodgeWindow.bottom + lodgeWindow.top) / 2),
    }
    expect(placementIssue(wall, portrait.position, portrait.width, portrait.height, [])).toBe('doorway')
    expect(portrait.hung).toBe(true)
  })
})
