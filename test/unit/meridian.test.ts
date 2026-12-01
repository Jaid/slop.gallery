import {afterAll, expect, test} from 'bun:test'

import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import {corridorHallFloor, corridorPassage, corridorTimberPaving} from '../../src/lib/gallery/corridor.ts'
import {insidePolygon, polygonArea} from '../../src/lib/gallery/floorPolygons.ts'
import {lodgeWindow} from '../../src/lib/gallery/lodge.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {meridian, meridianBays, meridianDial, meridianRibs, meridianStations} from '../../src/rooms/corridor/lib/meridian.ts'
import MeridianGeometry from '../../src/rooms/corridor/lib/MeridianGeometry.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'

const geometry = new MeridianGeometry
const material = new MeshBasicMaterial
const {x, floorY, north, south, crown, opalY, lampY} = meridian
const parts = [geometry.shell, geometry.ribs, geometry.casing, geometry.beads, geometry.fixtures, geometry.opals, geometry.dial, geometry.windowSlip]
const meshes = parts.map(part => new Mesh(part, material))
function ray(origin: Vector3, direction: Vector3, range = Infinity) {
  const raycaster = new Raycaster(origin, direction, 0, range)
  return raycaster.intersectObjects(meshes)
}
afterAll(() => {
  geometry.dispose()
  material.dispose()
})
test('the Meridian’s terrazzo takes only the straight run, leaving the elbow floors and navigation intact', () => {
  expect(polygonArea(corridorHallFloor)).toBeCloseTo((south - north) * corridorPassage.width)
  const room = slopGallery.room('corridor')
  for (const z of [north + 0.1, lodgeWindow.z, meridianDial.bay.z, south - 0.1]) {
    expect(insidePolygon(corridorHallFloor, x, z)).toBe(true)
    expect(corridorTimberPaving.some(floor => insidePolygon(floor, x, z))).toBe(false)
    expect(room.groundSurface([x, floorY, z])).toBe('stone')
  }
  for (const z of [north - 0.1, south + 0.1]) {
    expect(insidePolygon(corridorHallFloor, x, z)).toBe(false)
    expect(corridorTimberPaving.some(floor => insidePolygon(floor, x, z))).toBe(true)
    expect(room.groundSurface([x, floorY, z])).toBe('hollow')
  }
})
test('the bay axes align the opal fixtures with their sources and keep the Lodge window clear of the piers', () => {
  expect(meridianRibs[0]).toBe(north)
  expect(meridianRibs.at(-1)).toBeCloseTo(south)
  expect(meridianBays[1].z).toBeCloseTo(lodgeWindow.z)
  expect(meridianStations.map(({bay}) => bay.number)).toEqual([1, 2, 7, 12])
  for (const [i, bay] of meridianBays.entries()) {
    expect(meridianRibs[i] + 1.65).toBeLessThan(bay.z)
    expect(meridianRibs[i + 1] - 1.65).toBeGreaterThan(bay.z)
    const [hit] = ray(new Vector3(x, floorY + lampY, bay.z), new Vector3(0, 1, 0))
    expect(hit.object).toBe(meshes[5])
    expect(hit.point.y).toBeCloseTo(floorY + opalY, 5)
  }
})
test('the vault’s faces close both elbows from above while the two outer walking lanes remain open', () => {
  for (const u of [-1.34, 0, 1.34]) {
    const eye = new Vector3(x + u, floorY + 1.65, north - 0.1)
    expect(ray(eye, new Vector3(0, 0, 1), south - north + 0.2)).toHaveLength(0)
  }
  for (const [edge, direction] of [[north, 1], [south, -1]]) {
    for (const u of [-1.75, -1.35, 1.35, 1.75]) {
      const origin = new Vector3(x + u, floorY + crown - 0.08, edge - direction * 0.15)
      const [hit] = ray(origin, new Vector3(0, 0, direction), 0.3)
      expect(hit.object).toBe(meshes[0])
      expect(hit.distance).toBeCloseTo(0.15, 5)
    }
  }
})
test('the hall batches finite geometry into a small static mesh set', () => {
  expect(parts.reduce((sum, part) => sum + triangleCount(part), 0)).toBeLessThan(30_000)
  for (const part of parts) {
    expect([...part.getAttribute('position').array].every(Number.isFinite)).toBe(true)
    expect([...part.getAttribute('normal').array].every(Number.isFinite)).toBe(true)
  }
})
