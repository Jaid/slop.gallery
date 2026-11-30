import {afterAll, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {computeMeshVolume} from 'three-bvh-csg'
import {MeshBVH} from 'three-mesh-bvh'
import {Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import {salonSculptureSocket} from '../../src/lib/gallery/salon.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {createSculpture} from '../../src/sculptures/index.ts'
import SutureGeometry from '../../src/sculptures/suture/SutureGeometry.ts'

const entry = createSculpture('suture')
const shell = new SutureGeometry
const material = new MeshBasicMaterial
const model = new Mesh(shell, material)
afterAll(() => {
  material.dispose()
  shell.dispose()
})
test('the shell fits on the socket and its catalog mass counts stone rather than the air in the chambers', () => {
  expect(triangleCount(shell)).toBeLessThanOrEqual(32_768)
  shell.computeBoundingBox()
  const {min, max} = shell.boundingBox!
  expect(min.y).toBe(0)
  const [width, , depth] = salonSculptureSocket.size
  expect(Math.max(-min.x, max.x)).toBeLessThan(width / 2)
  expect(Math.max(-min.z, max.z)).toBeLessThan(depth / 2)
  for (const [axis, side] of shell.boundingBox!.getSize(new Vector3).toArray().entries()) {
    expect(side).toBeCloseTo(entry.size[axis], 2)
  }
  expect(Math.abs(computeMeshVolume(shell) * 2500 - entry.mass)).toBeLessThan(0.01 * entry.mass)
})
test('the coil, rounded lips and flat heel form one closed surface without intersecting folds', () => {
  // Every directed edge occurs once, with a neighbor using the same two vertices in reverse.
  const count = shell.getAttribute('position').count
  const {array: indices} = shell.index!
  const edges = new Set<number>
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]
    const b = indices[i + 1]
    const c = indices[i + 2]
    edges.add(a * count + b).add(b * count + c).add(c * count + a)
  }
  expect(edges.size).toBe(indices.length)
  expect(edges.values().every(edge => edges.has(edge % count * count + Math.floor(edge / count)))).toBe(true)
  // In particular, returning the outer whorl to the sole must not fold the floor of a pocket through its walls.
  const tree = new MeshBVH(shell, {indirect: true})
  expect(tree.bvhcast(tree, new Matrix4, {
    intersectsTriangles(a, b, i, j) {
      if (i >= j || [a.a, a.b, a.c].some(p => p.equals(b.a) || p.equals(b.b) || p.equals(b.c))) {
        return false
      }
      return a.intersectsTriangle(b)
    },
  })).toBe(false)
})
test('Suture rests on its heel and the collision follows the open coil and the cut face', async () => {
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
      expect(share).toBeGreaterThan(0)
      world.createCollider(RAPIER.ColliderDesc.convexHull(points)!.setMass(entry.mass * share), body)
    }
    for (let i = 0; i < 300; i++) {
      world.step()
    }
    expect(body.mass()).toBeCloseTo(entry.mass, 1)
    model.position.copy(body.translation())
    model.quaternion.copy(body.rotation())
    model.updateMatrixWorld()
    expect(body.isSleeping()).toBe(true)
    expect(model.position.length()).toBeLessThan(0.005)
    expect(Math.abs(model.quaternion.w)).toBeGreaterThan(Math.cos(Math.PI / 720)) // less than half a degree of tilt
    const probe = (x: number, y: number, side = 1) => {
      const origin = new Vector3(x, y, 2 * side)
      const direction = new Vector3(0, 0, -side)
      const ray = new Raycaster(origin, direction, 0, 4)
      const visible = ray.intersectObject(model).at(0)
      const physical = world.castRay(new RAPIER.Ray(origin, direction), 4, true)
      if (!visible) {
        expect(physical).toBeNull()
        return
      }
      expect(Math.abs(visible.distance - physical!.timeOfImpact)).toBeLessThan(0.08)
      return visible.distance
    }
    expect(probe(-0.44, 1.28)).toBeUndefined() // the eye
    expect(probe(0.15, 1.28)).toBeUndefined() // daylight between turns
    expect(probe(0.8, 1.42)).toBeLessThan(1) // the last septum rises proud of the cut
    expect(probe(-0.216, 0.367)).toBeGreaterThan(2.2) // inside the chamber above the heel
    expect(probe(0.554, 2.236)).toBeGreaterThan(2.3) // the open mouth
    expect(probe(0.554, 2.236, -1)).toBeLessThan(1.3) // its intact back
  } finally {
    world.free()
  }
})
