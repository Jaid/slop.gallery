import {afterAll, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {Mesh, MeshBasicMaterial, Quaternion, Raycaster, Vector3} from 'three/webgpu'

import {triangleCount} from '../../src/lib/geometry.ts'
import {orbRadius} from '../../src/orbs/index.ts'
import {createSculpture} from '../../src/sculptures/index.ts'
import SoundingsGeometry from '../../src/sculptures/soundings/SoundingsGeometry.ts'
import {chambers, whorl} from '../../src/sculptures/soundings/whorl.ts'

const entry = createSculpture('soundings')
const shell = new SoundingsGeometry
const material = new MeshBasicMaterial
const model = new Mesh(shell, material)
afterAll(() => {
  shell.dispose()
  material.dispose()
})
test('Soundings fits the catalog dimensions on its sole and encloses the stated mass of stone', () => {
  shell.computeBoundingBox()
  const box = shell.boundingBox!
  expect(box.min.y).toBe(0)
  for (const [axis, length] of box.getSize(new Vector3).toArray().entries()) {
    expect(length).toBeCloseTo(entry.size[axis], 2)
  }
  expect(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z)).toBeLessThan(1.6)
  const triangles = triangleCount(shell)
  expect(triangles).toBeLessThanOrEqual(32_768)
  const positions = shell.getAttribute('position')
  const index = shell.index!.array
  const a = new Vector3
  const b = new Vector3
  const c = new Vector3
  const edges = new Set<number>
  let volume = 0
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(positions, index[i])
    b.fromBufferAttribute(positions, index[i + 1])
    c.fromBufferAttribute(positions, index[i + 2])
    volume += a.dot(b.cross(c)) / 6
    for (let j = 0; j < 3; j++) {
      edges.add(index[i + j] * positions.count + index[i + (j + 1) % 3])
    }
  }
  // Each directed edge occurs once, with exactly one return edge: even the seam between successive whorls is welded.
  expect(edges.size).toBe(index.length)
  expect(edges.values().every(edge => edges.has(edge % positions.count * positions.count + Math.floor(edge / positions.count)))).toBe(true)
  // A closed shell with one tunnel per chamber plus the eye at the center.
  expect(positions.count - edges.size / 2 + triangles).toBe(2 - 2 * (chambers + 1))
  expect(Math.abs(volume * 2500 - entry.mass)).toBeLessThan(entry.mass * 0.01)
})
test('Soundings stands level, with solid septa between sixteen open chambers', async () => {
  await RAPIER.init()
  const world = new RAPIER.World({
    x: 0,
    y: -9.81,
    z: 0,
  })
  try {
    world.createCollider(RAPIER.ColliderDesc.cuboid(1.6, 0.15, 1.6).setTranslation(0, -0.15, 0))
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic())
    for (const {points, share} of shell.hulls) {
      expect(share).toBeGreaterThan(0)
      world.createCollider(RAPIER.ColliderDesc.convexHull(points)!.setMass(entry.mass * share), body)
    }
    for (let i = 0; i < 240; i++) {
      world.step()
    }
    expect(body.mass()).toBeCloseTo(entry.mass, 1)
    const {x, y, z} = body.translation()
    expect(Math.hypot(x, y, z)).toBeLessThan(0.005)
    expect(Math.abs(body.rotation().w)).toBeCloseTo(1, 5)
    const direction = new Vector3(0, 0, -1)
    const ray = new Raycaster(undefined, direction, 0, 4)
    const origin = new Vector3
    for (let i = 0; i < chambers; i++) {
      origin.set(...whorl(i + 0.54, 0.55, 0.85)).setZ(2)
      ray.set(origin, direction)
      expect(ray.intersectObject(model)).toHaveLength(0)
      expect(world.castRay(new RAPIER.Ray(origin, direction), 4, true)).toBeNull()
      if (i >= chambers - 3) {
        expect(world.castShape(origin, new Quaternion, direction, new RAPIER.Ball(orbRadius), 0, 4, true)).toBeNull()
      }
      // Shift from the vent onto its partition: both rays should now strike the same cut face.
      origin.set(...whorl(i + 0.025, 0.5, 0)).setZ(2)
      ray.set(origin, direction)
      const surface = ray.intersectObject(model)[0].distance
      const contact = world.castRay(new RAPIER.Ray(origin, direction), 4, true)!.timeOfImpact
      expect(Math.abs(surface - contact)).toBeLessThan(0.03)
    }
  } finally {
    world.free()
  }
})
