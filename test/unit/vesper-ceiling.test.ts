import type {BufferGeometry} from 'three/webgpu'

import {afterAll, describe, expect, test} from 'bun:test'

import RAPIER from '@dimforge/rapier3d-compat'
import {MeshBVH} from 'three-mesh-bvh'
import {DoubleSide, Ray, Vector3} from 'three/webgpu'

import {wallFace, wallTop} from '#src/lib/gallery/architectureDimensions.ts'
import {lobbyBalcony} from '#src/lib/gallery/lobbyBalcony.ts'
import {portals} from '#src/lib/gallery/roomVisibility.ts'
import {middaySun} from '#src/lib/gallery/sun.ts'
import {vesper} from '#src/lib/gallery/vesper.ts'
import winterGarden from '#src/lib/gallery/vesper/arcade.ts'
import {arcade, glassBox} from '#src/lib/gallery/vesper/plan.ts'
import vesperCeiling from '#src/lib/gallery/vesperCeiling.ts'

import {collapsedTriangles, expectClosedAndOutward} from './fixtures/geometry.ts'

const {center, size} = vesper
const [faceX, faceZ] = size.map(value => value / 2 - wallFace)
const setbackX = -lobbyBalcony.outerX - wallFace - center[0]
const vertices = (part: BufferGeometry) => {
  const positions = part.getAttribute('position')
  return Array.from({length: positions.count}, (_, i) => {
    const vertex = new Vector3
    return vertex.fromBufferAttribute(positions, i)
  })
}
const closest = (ray: Ray, surfaces: Array<MeshBVH>) => Math.min(...surfaces.map(bvh => bvh.raycastFirst(ray, DoubleSide)?.distance ?? Infinity))
describe('the Vesper’s glasshouse', () => {
  const ceiling = winterGarden(size)
  const {bridge, plaster, glass, bars, gilt, trim} = ceiling
  const parts = [bridge, plaster, glass, bars, gilt, trim]
  const [frame, lining, pane, ...ornament] = parts.map(geometry => new MeshBVH(geometry))
  const iron = ornament.at(-1)!
  afterAll(() => ceiling.dispose())
  test('a solid casting from wall to wall, with equal returns under the walk and its mirror', () => {
    expectClosedAndOutward(plaster)
    for (const part of parts) {
      expect(collapsedTriangles(part)).toBe(0)
      expect(vertices(part).every(({x, y, z}) => Math.abs(x) <= (y >= wallTop ? setbackX : faceX) + 1e-5 && Math.abs(z) <= faceZ + 1e-5 && y > wallTop - 0.06 && y <= vesperCeiling.ridgeY + 1e-5)).toBe(true)
    }
    for (const side of [-1, 1]) {
      for (const z of [-11.87, -5.23, 0, 3.42, 11.84]) {
        for (const x of [faceX - 0.01, faceX - 0.5, setbackX + 0.01]) {
          expect(closest(new Ray(new Vector3(side * x, 0, z), new Vector3(0, 1, 0)), [lining])).toBeCloseTo(wallTop - 0.01, 5)
        }
      }
    }
  })
  test('the glass looks in, its framing stays inside it and its portals also cover reflections', () => {
    const box = glassBox(center, false)
    const reflection = glassBox(center, true)
    expect(glass.boundingBox!.max.y).toBeCloseTo(vesperCeiling.ridgeY, 5)
    for (const part of [glass, bars]) {
      const normals = part.getAttribute('normal')
      for (const [i, p] of vertices(part).entries()) {
        const {half: [rx, rz], sill} = arcade
        const x = Math.abs(p.x)
        const dz = Math.abs(p.z)
        expect(p.y).toBeGreaterThanOrEqual(sill - 1e-5)
        expect(x).toBeLessThanOrEqual(rx + 1e-5)
        const radial = Math.hypot(x / rx, (p.y - sill) / (vesperCeiling.ridgeY - sill))
        if (part === glass && dz < rz - 1e-5) {
          expect(radial).toBeCloseTo(1, 5)
        }
        expect(radial).toBeLessThanOrEqual(1 + 1e-5)
        if (part !== glass) {
          continue
        }
        const inward = new Vector3(0, sill, 0)
        const normal = new Vector3
        expect(inward.sub(p).dot(normal.fromBufferAttribute(normals, i))).toBeGreaterThan(0)
        const global = p.clone().add(new Vector3(center[0], 0, center[1]))
        expect(box.distanceToPoint(global)).toBeLessThan(1e-5)
        global.y *= -1
        expect(reflection.distanceToPoint(global)).toBeLessThan(1e-5)
      }
    }
  })
  test('the sun reaches the room only through the glazing, about a quarter of it at noon', () => {
    const sun = new Vector3(...middaySun)
    const opaque = [frame, lining, ...ornament]
    let lit = 0
    let total = 0
    for (let x = -faceX + 0.011; x < faceX; x += 0.19) {
      for (let z = -faceZ + 0.017; z < faceZ; z += 0.19) {
        const at = new Vector3(x, wallTop, z)
        const ray = new Ray(at.addScaledVector(sun, -0.06 / sun.y), sun)
        const roof = closest(ray, [pane])
        expect(Math.min(roof, closest(ray, [lining]))).toBeFinite()
        if (roof < closest(ray, opaque)) {
          lit++
        }
        total++
      }
    }
    expect(lit / total).toBeGreaterThan(0.2)
    expect(lit / total).toBeLessThan(0.32)
  })
  test('Rapier follows the actual inner shell, structural members and glass from below and across the room', async () => {
    await RAPIER.init()
    const world = new RAPIER.World({
      x: 0,
      y: 0,
      z: 0,
    })
    try {
      world.createCollider(RAPIER.ColliderDesc.trimesh(...ceiling.collision, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES))
      world.step()
      let shoes = 0
      const probe = (origin: Vector3, direction: Vector3, range: number) => {
        const ray = new Ray(origin, direction)
        const distance = closest(ray, [frame, lining, pane])
        const hit = world.castRay(new RAPIER.Ray(origin, direction), range, true)
        // Only the arches’ iron shoes may come before them.
        if (hit && hit.timeOfImpact < distance - 1e-4) {
          expect(hit.timeOfImpact).toBeCloseTo(closest(ray, [iron]), 4)
          shoes++
        } else if (distance < range) {
          expect(hit?.timeOfImpact).toBeCloseTo(distance, 4)
        } else {
          expect(hit).toBeNull()
        }
      }
      for (let x = -faceX + 0.091; x < faceX; x += 0.31) {
        for (let z = -faceZ + 0.128; z < faceZ; z += 0.37) {
          probe(new Vector3(x, 1.6, z), new Vector3(0, 1, 0), 12)
        }
        if (Math.abs(x) < 3.15) {
          probe(new Vector3(x, 6.93, -1.61), new Vector3(0, 0, 1), 3.22)
        }
      }
      expect(shoes).toBeGreaterThan(0)
    } finally {
      world.free()
    }
  })
  test('the Lobby’s vault shows through it from below, and in the floor’s reflection', () => {
    for (const mirrored of [false, true]) {
      const sign = mirrored ? -1 : 1
      const through = portals.filter(({rooms, box}) => rooms.includes('vesper') && rooms.includes('lobby') && box.getCenter(new Vector3).y * sign > wallTop)
      expect(through.map(({box}) => box)).toEqual([glassBox(center, mirrored)])
    }
  })
})
