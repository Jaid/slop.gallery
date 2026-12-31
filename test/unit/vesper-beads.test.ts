import type {WallOpening} from '../../src/lib/placement/wallGeometry.ts'

import {expect, test} from 'bun:test'

import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import {baseboardBandFront, wallFace} from '../../src/lib/gallery/architectureDimensions.ts'
import {vesper} from '../../src/lib/gallery/vesper.ts'
import vesperBeads from '../../src/lib/gallery/vesperBeads.ts'
import walls from '../../src/rooms/vesper/walls.ts'
import {collapsedTriangles} from './fixtures/geometry.ts'

test('the Vesper’s beads run round the room from corner to corner, but not through its doorways', () => {
  const beads = new Mesh(vesperBeads(), new MeshBasicMaterial)
  const {geometry} = beads
  expect(collapsedTriangles(geometry)).toBe(0)
  geometry.computeBoundingBox()
  const {min, max} = geometry.boundingBox!
  for (const {x, z} of [min, max]) {
    expect(Math.abs(x)).toBeCloseTo(vesper.size[0] / 2 - wallFace, 5)
    expect(Math.abs(z)).toBeCloseTo(vesper.size[1] / 2 - wallFace, 5)
  }
  for (const {center: [x, , z], holes, rotation, width} of Object.values(walls)) {
    const [c, s] = [Math.round(Math.cos(rotation)), Math.round(Math.sin(rotation))]
    // toward the wall just over the middle of the bead on its baseboard, from half a meter off it
    const hit = (u: number) => {
      const ray = new Raycaster(new Vector3(x + c * u + s * 0.5, 0.186, z + c * 0.5 - s * u), new Vector3(-s, 0, -c), 0, 0.5)
      return ray.intersectObject(beads).at(0)?.distance
    }
    for (const u of [-width / 2 + 0.4, width / 2 - 0.4]) {
      expect(hit(u)).toBeCloseTo(0.5 - baseboardBandFront - 0.008 * 0.8, 3)
    }
    for (const hole of Object.values<WallOpening>(holes ?? {})) {
      expect(hit(hole.u)).toBeUndefined()
    }
  }
})
