import {afterAll, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {MeshBVH} from 'three-mesh-bvh'
import {Matrix4, Mesh, MeshBasicMaterial, Quaternion, Raycaster, Vector3} from 'three/webgpu'

import {salonSculptureSocket} from '../../src/lib/gallery/salon.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {createSculpture} from '../../src/sculptures/index.ts'
import TideLedgerGeometry from '../../src/sculptures/tide-ledger/TideLedgerGeometry.ts'

const entry = createSculpture('tide-ledger')
const stone = new TideLedgerGeometry
const material = new MeshBasicMaterial
const mesh = new Mesh(stone, material)
afterAll(() => {
  material.dispose()
  stone.dispose()
})
test('Tide Ledger fits the socket and is a closed, outward-facing carving of the cataloged size and mass', () => {
  expect(triangleCount(stone)).toBeLessThanOrEqual(32_768)
  stone.computeBoundingBox()
  const bounds = stone.boundingBox!
  expect(bounds.min.y).toBe(0)
  const [width, , depth] = salonSculptureSocket.size
  expect(Math.max(-bounds.min.x, bounds.max.x)).toBeLessThan(width / 2)
  expect(Math.max(-bounds.min.z, bounds.max.z)).toBeLessThan(depth / 2)
  for (const [i, length] of bounds.getSize(new Vector3).toArray().entries()) {
    expect(length).toBeCloseTo(entry.size[i], 2)
  }
  const positions = stone.getAttribute('position')
  const indices = stone.index!.array
  const edges = new Set<number>
  const [a, b, c] = [new Vector3, new Vector3, new Vector3]
  let volume = 0
  for (let i = 0; i < indices.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      edges.add(indices[i + j] * positions.count + indices[i + (j + 1) % 3])
    }
    a.fromBufferAttribute(positions, indices[i])
    b.fromBufferAttribute(positions, indices[i + 1])
    c.fromBufferAttribute(positions, indices[i + 2])
    volume += a.dot(b.cross(c)) / 6
  }
  // Every directed edge occurs once, with its reverse on the neighboring triangle, including where the rim meets each skin.
  expect(edges.size).toBe(indices.length)
  for (const key of edges) {
    if (!edges.has(key % positions.count * positions.count + Math.floor(key / positions.count))) {
      throw new Error(`Open edge ${key} in the shell.`)
    }
  }
  expect(Math.abs(volume * 2500 - entry.mass)).toBeLessThan(0.01 * entry.mass)
})
test('the rolled lip does not fold through itself and adjacent turns of the shell never intersect', () => {
  const bvh = new MeshBVH(stone, {indirect: true})
  const indices = stone.index!.array
  expect(bvh.bvhcast(bvh, new Matrix4, {intersectsTriangles(a, b, i, j) {
    if (j <= i) {
      return false
    }
    // Contact at a shared vertex or edge is intentional.
    for (let k = 0; k < 3; k++) {
      const n = indices[3 * i + k]
      for (let l = 0; l < 3; l++) {
        if (n === indices[3 * j + l]) {
          return false
        }
      }
    }
    return a.intersectsTriangle(b)
  }})).toBe(false)
})
test('the shell rests on its sawn heel, lets an orb through its eye and has deep collidable chambers', async () => {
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
    for (const {points, share} of stone.hulls) {
      world.createCollider(RAPIER.ColliderDesc.convexHull(points)!.setMass(entry.mass * share), body)
    }
    for (let i = 0; i < 240; i++) {
      world.step()
    }
    expect(body.mass()).toBeCloseTo(entry.mass, 1)
    const shift = body.translation()
    expect(Math.hypot(shift.x, shift.y, shift.z)).toBeLessThan(0.005)
    expect(Math.abs(body.rotation().w)).toBeCloseTo(1, 5)
    const direction = new Vector3(0, 0, -1)
    const probe = (x: number, y: number) => {
      const origin = new Vector3(x, y, 2)
      const ray = new Raycaster(origin, direction, 0, 4)
      const visible = ray.intersectObject(mesh).at(0)?.distance
      const physical = world.castRay(new RAPIER.Ray(origin, direction), 4, true)?.timeOfImpact
      if (visible === undefined) {
        expect(physical).toBeUndefined()
      } else {
        expect(Math.abs(physical! - visible)).toBeLessThan(0.08)
      }
      return visible
    }
    expect(probe(-0.26, 1.28)).toBeUndefined() // eye
    expect(world.castShape(new Vector3(-0.26, 1.28, 2), new Quaternion, direction, new RAPIER.Ball(0.14), 0, 4, true)).toBeNull()
    expect(probe(0.34, 1.3)).toBeUndefined() // the slit of daylight between turns
    expect(probe(0.52, 1.22)).toBeLessThan(1.8) // the rail next to it
    expect(probe(0.77, 2.03)).toBeGreaterThan(2.6) // the last full chamber
    expect(probe(0.6, 2.77)).toBeGreaterThan(2.4) // inside the open mouth
  } finally {
    world.free()
  }
})
