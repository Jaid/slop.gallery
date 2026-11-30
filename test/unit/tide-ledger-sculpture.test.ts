import {afterAll, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import {salonSculptureSocket} from '../../src/lib/gallery/salon.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {createSculpture} from '../../src/sculptures/index.ts'
import TideLedgerGeometry from '../../src/sculptures/tide-ledger/TideLedgerGeometry.ts'

const entry = createSculpture('tide-ledger')
const carving = new TideLedgerGeometry
const material = new MeshBasicMaterial
const mesh = new Mesh(carving, material)
afterAll(() => {
  carving.dispose()
  material.dispose()
})
test('Tide Ledger is a closed stone surface that fits its socket and accounts for its catalog size and mass', () => {
  expect(triangleCount(carving)).toBeLessThanOrEqual(32_768)
  carving.computeBoundingBox()
  const {min, max} = carving.boundingBox!
  expect(min.y).toBe(0)
  const [width, , depth] = salonSculptureSocket.size
  expect(Math.max(-min.x, max.x)).toBeLessThan(width / 2)
  expect(Math.max(-min.z, max.z)).toBeLessThan(depth / 2)
  const size = carving.boundingBox!.getSize(new Vector3).toArray()
  for (const [axis, length] of size.entries()) {
    expect(length).toBeCloseTo(entry.size[axis], 2)
  }
  const points = carving.getAttribute('position')
  const indices = carving.index!.array
  const edges = new Set<number>
  const a = new Vector3
  const b = new Vector3
  const c = new Vector3
  let volume = 0
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i]
    const ib = indices[i + 1]
    const ic = indices[i + 2]
    edges.add(ia * points.count + ib).add(ib * points.count + ic).add(ic * points.count + ia)
    a.fromBufferAttribute(points, ia)
    b.fromBufferAttribute(points, ib)
    c.fromBufferAttribute(points, ic)
    volume += a.dot(b.cross(c)) / 6
  }
  // Every directed edge occurs once and returns on its neighbor, even where the rounded ends close the U of the shell.
  expect(edges.size).toBe(indices.length)
  expect([...edges].every(edge => edges.has(edge % points.count * points.count + Math.floor(edge / points.count)))).toBe(true)
  expect(Math.abs(volume * 2500 - entry.mass)).toBeLessThan(entry.mass * 0.01)
})
test('Tide Ledger rests on its heel with air between the turns and a deep chamber on either side of the last septum', async () => {
  await RAPIER.init()
  const world = new RAPIER.World({
    x: 0,
    y: -9.81,
    z: 0,
  })
  try {
    const [w, h, d] = salonSculptureSocket.size
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(0, -h / 2, 0))
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic())
    for (const {points, share} of carving.hulls) {
      expect(share).toBeGreaterThan(0)
      world.createCollider(RAPIER.ColliderDesc.convexHull(points)!.setMass(entry.mass * share), body)
    }
    for (let i = 0; i < 240; i++) {
      world.step()
    }
    expect(body.mass()).toBeCloseTo(entry.mass, 1)
    const position = body.translation()
    expect(Math.hypot(position.x, position.y, position.z)).toBeLessThan(0.005)
    expect(Math.abs(body.rotation().w)).toBeCloseTo(1, 5)
    const surfaceZ = (x: number, y: number, side = 1) => {
      const from = new Vector3(x, y, 3 * side)
      const direction = new Vector3(0, 0, -side)
      const ray = new Raycaster(from, direction, 0, 6)
      const visible = ray.intersectObject(mesh).at(0)
      const solid = world.castRay(new RAPIER.Ray(from, direction), 6, true)
      if (!visible) {
        expect(solid).toBeNull()
        return
      }
      expect(Math.abs(solid!.timeOfImpact - visible.distance)).toBeLessThan(0.06)
      return visible.point.z
    }
    expect(surfaceZ(-0.68, 1.95)).toBeUndefined() // the eye
    expect(surfaceZ(0, 2)).toBeUndefined() // daylight between whorls
    const crest = surfaceZ(0.8, 1.5)!
    const lastPocket = surfaceZ(0.8, 1.2)!
    const mouth = surfaceZ(0.8, 2.3)!
    expect(crest - Math.max(lastPocket, mouth)).toBeGreaterThan(0.5)
    expect(lastPocket - surfaceZ(0.8, 1.2, -1)!).toBeGreaterThan(0.15) // the uncut back, not a hole through the stone
  } finally {
    world.free()
  }
})
