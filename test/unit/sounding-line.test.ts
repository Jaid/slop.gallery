import {afterAll, expect, test} from 'bun:test'

import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import corridor, {corridorBoardPaving, corridorLanding, soundingArches, soundingHall, soundingPaving} from '../../src/lib/gallery/corridor.ts'
import {insidePolygon, polygonArea} from '../../src/lib/gallery/floorPolygons.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {faceY, plateWidth, radius, soundings, spring} from '../../src/rooms/corridor/soundingHall/layout.ts'
import SoundingHallGeometry from '../../src/rooms/corridor/soundingHall/SoundingHallGeometry.ts'
import slopGallery from '../../src/worlds/gallery/index.ts'

const geometry = new SoundingHallGeometry
const material = new MeshBasicMaterial
const meshes = geometry.parts.map(part => new Mesh(part, material))
afterAll(() => {
  material.dispose()
  geometry.dispose()
})
test('wood hands over to one level mosaic at the arches, in both the paving and the footsteps', () => {
  const [x] = corridor.center
  const {north, south} = soundingHall
  expect(polygonArea(soundingPaving)).toBeCloseTo((south - north) * corridor.size[0], 5)
  for (const z of [north - 0.1, north + 0.1, ...soundings.map(s => s.z), south - 0.1, south + 0.1]) {
    const tiled = z > north && z < south
    expect(insidePolygon(soundingPaving, x, z)).toBe(tiled)
    expect(corridorBoardPaving.some(floor => insidePolygon(floor, x, z))).toBe(!tiled)
    expect(slopGallery.groundSurface('corridor', [x, corridor.floorY, z])).toBe(tiled ? 'stone' : 'hollow')
  }
  expect(slopGallery.groundSurface('corridor', [corridorLanding.path[0][0], corridorLanding.floorY, corridorLanding.path[0][1]])).toBe('hollow')
})
test('both vault ends close the sliver above the tile backing all the way to the structural wall', () => {
  const vault = new Mesh(geometry.vault, material)
  for (const [end, direction] of [[soundingHall.north, 1], [soundingHall.south, -1]]) {
    for (const side of [-1, 1]) {
      const ray = new Raycaster(new Vector3(corridor.center[0] + side * (radius + 0.02), corridor.floorY + spring + 0.05, end - 0.15 * direction), new Vector3(0, 0, direction))
      expect(ray.intersectObject(vault)[0]?.distance).toBeCloseTo(0.15, 5)
    }
  }
})
test('each bay looks onto its own atlas row, upright from the aisle and paired with its depth instrument on the opposite wall', () => {
  expect(soundings).toHaveLength(soundingHall.bays)
  for (const [i, {side, z}] of soundings.entries()) {
    expect(z - plateWidth / 2).toBeGreaterThan(soundingArches[i] + soundingHall.pierDepth / 2)
    expect(z + plateWidth / 2).toBeLessThan(soundingArches[i + 1] - soundingHall.pierDepth / 2)
    for (const [toward, part] of [[side, geometry.plates], [-side, geometry.dials]] as const) {
      for (const h of [0, 0.12]) {
        const ray = new Raycaster(new Vector3(corridor.center[0], corridor.floorY + faceY + h, z), new Vector3(toward, 0, 0))
        const hit = ray.intersectObjects(meshes)[0]
        expect(hit.object).toBe(meshes.find(mesh => mesh.geometry === part)!)
        expect(hit.uv!.x).toBeCloseTo(0.5, 4)
        expect(hit.uv!.y).toBeGreaterThan((soundings.length - i - 1) / soundings.length)
        expect(hit.uv!.y).toBeLessThan((soundings.length - i) / soundings.length)
        const middle = 1 - (i + 0.5) / soundings.length
        if (h === 0) {
          expect(hit.uv!.y).toBeCloseTo(middle, 4)
        } else {
          expect(hit.uv!.y).toBeGreaterThan(middle)
        }
      }
    }
  }
  // The pierced castings, vaulted shell and all twelve exhibits are merged by finish, not a draw per ornament.
  expect(geometry.parts.reduce((sum, part) => sum + triangleCount(part), 0)).toBeLessThan(32_768)
})
