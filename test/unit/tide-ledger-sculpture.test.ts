import {afterAll, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {Mesh, MeshBasicMaterial, Quaternion, Raycaster, Vector3} from 'three/webgpu'

import {salonSculptureSocket} from '../../src/lib/gallery/salon.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {createSculpture} from '../../src/sculptures/index.ts'
import TideLedgerGeometry from '../../src/sculptures/tide-ledger/TideLedgerGeometry.ts'

const entry = createSculpture('tide-ledger')
const shell = new TideLedgerGeometry
const material = new MeshBasicMaterial
const mesh = new Mesh(shell, material)
afterAll(() => {
  shell.dispose()
  material.dispose()
})
test('Tide Ledger’s closed shell fits the socket and encloses its catalog mass of stone, not the air in its chambers', () => {
  expect(triangleCount(shell)).toBeLessThanOrEqual(32_768)
  shell.computeBoundingBox()
  const bounds = shell.boundingBox!
  expect(bounds.min.y).toBe(0)
  const size = bounds.getSize(new Vector3).toArray()
  for (const [axis, length] of size.entries()) {
    expect(length).toBeCloseTo(entry.size[axis], 2)
  }
  const [width, , depth] = salonSculptureSocket.size
  expect(Math.max(-bounds.min.x, bounds.max.x)).toBeLessThan(width / 2)
  expect(Math.max(-bounds.min.z, bounds.max.z)).toBeLessThan(depth / 2)
  const position = shell.getAttribute('position')
  const index = shell.index!.array
  const a = new Vector3
  const b = new Vector3
  const c = new Vector3
  const edges = new Set<number>
  let volume = 0
  let smallestFace = Infinity
  const normal = new Vector3
  for (let i = 0; i < index.length; i += 3) {
    const [p, q, r] = [index[i], index[i + 1], index[i + 2]]
    a.fromBufferAttribute(position, p)
    b.fromBufferAttribute(position, q)
    c.fromBufferAttribute(position, r)
    volume += a.dot(normal.crossVectors(b, c)) / 6
    smallestFace = Math.min(smallestFace, b.sub(a).cross(c.sub(a)).lengthSq())
    edges.add(p * position.count + q)
    edges.add(q * position.count + r)
    edges.add(r * position.count + p)
  }
  // Even at the curved lip and the sawn foot, each directed edge has exactly one oppositely wound mate.
  expect(smallestFace).toBeGreaterThan(0)
  expect(edges.size).toBe(index.length)
  expect([...edges].every(edge => edges.has(edge % position.count * position.count + Math.floor(edge / position.count)))).toBe(true)
  expect(Math.abs(volume * 2500 - entry.mass)).toBeLessThan(entry.mass * 0.01)
})
test('the carving stands on its keel, with physical recesses behind the septa and a throat deep enough to swallow an orb', async () => {
  await RAPIER.init()
  const world = new RAPIER.World({
    x: 0,
    y: -9.81,
    z: 0,
  })
  try {
    const [width, height, depth] = salonSculptureSocket.size
    world.createCollider(RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2).setTranslation(0, -height / 2, 0))
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic())
    for (const {points, share} of shell.hulls) {
      world.createCollider(RAPIER.ColliderDesc.convexHull(points)!.setMass(entry.mass * share), body)
    }
    for (let i = 0; i < 240; i++) {
      world.step()
    }
    expect(body.mass()).toBeCloseTo(entry.mass, 1)
    const {x, y, z} = body.translation()
    expect(Math.hypot(x, y, z)).toBeLessThan(0.005)
    expect(Math.abs(body.rotation().w)).toBeCloseTo(1, 5)
    const probe = (origin: Vector3, direction: Vector3) => {
      direction.normalize()
      const ray = new Raycaster(origin, direction, 0, 3)
      const visual = ray.intersectObject(mesh).at(0)
      const physical = world.castRay(new RAPIER.Ray(origin, direction), 3, true)
      if (!visual) {
        expect(physical).toBeNull()
        return
      }
      expect(Math.abs(physical!.timeOfImpact - visual.distance)).toBeLessThan(0.07)
      return visual.distance
    }
    const inward = new Vector3(0.296, 0, -0.955)
    expect(probe(new Vector3(-0.85, 1.53, 1.85), inward)).toBeUndefined() // daylight in the eye
    expect(probe(new Vector3(-1.52, 1.13, 1.64), inward)).toBeLessThan(1.7) // a septum
    expect(probe(new Vector3(-1.4, 0.83, 1.68), inward)).toBeGreaterThan(2.4) // the adjacent pocket
    const lip = new Vector3(0.67, 2.5, 0.43)
    const downThroat = new Vector3(-0.04, -1, -0.04)
    expect(probe(lip, downThroat)).toBeGreaterThan(1.6)
    const drop = world.castShape(lip, new Quaternion, new Vector3(0, -1, 0), new RAPIER.Ball(0.14), 0, 2, true)
    expect(drop?.collider.parent()?.handle).toBe(body.handle)
    expect(drop!.time_of_impact).toBeGreaterThan(1.3)
  } finally {
    world.free()
  }
})
