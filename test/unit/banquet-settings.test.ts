import type {Setting} from '../../src/rooms/banquet/food/index.ts'

import {describe, expect, test} from 'bun:test'

import {Box3, Mesh, MeshBasicNodeMaterial, Raycaster, Vector3} from 'three/webgpu'

import {banquetSettings, banquetTable, plateWell} from '../../src/lib/gallery/banquet.ts'
import {pumpkin} from '../../src/lib/gallery/curios/index.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {graphicsProfiles} from '../../src/lib/rendering/graphicsMode.ts'
import {courses} from '../../src/rooms/banquet/food/index.ts'
import {plateGeometry} from '../../src/rooms/banquet/food/plate.ts'

const settings = Object.keys(banquetSettings) as Array<Setting>
describe('the five settings on the Banquet table', () => {
  test('each charger stands on the wood, clear of the others and inside the edges', () => {
    expect(settings.toSorted()).toEqual(['fish', 'flan', 'pretzel', 'pumpkin', 'sushi'])
    // Only the pumpkin comes from Props, so it leaves an empty charger behind when picked up.
    expect(settings.filter(id => !courses[id])).toEqual(['pumpkin'])
    const plate = plateGeometry(1)
    const material = new MeshBasicNodeMaterial
    try {
      const mesh = new Mesh(plate, material)
      const boxes: Array<Box3> = []
      for (const {x, z, scale, yaw} of Object.values(banquetSettings)) {
        mesh.scale.set(scale[0], 1, scale[1])
        mesh.rotation.y = yaw
        mesh.position.set(x, banquetTable.height, z)
        const box = new Box3
        box.setFromObject(mesh, true)
        expect(box.min.y).toBeCloseTo(banquetTable.height, 6)
        expect(Math.max(-box.min.x, box.max.x)).toBeLessThan(banquetTable.width / 2)
        expect(Math.max(-box.min.z, box.max.z)).toBeLessThan(banquetTable.length / 2)
        expect(boxes.some(other => other.intersectsBox(box))).toBe(false)
        boxes.push(box)
      }
    } finally {
      plate.dispose()
      material.dispose()
    }
  })
  for (const [quality, profile] of Object.entries(graphicsProfiles)) {
    test(`in ${quality}, every complete serving fits its plate and its food budget`, () => {
      const plate = plateGeometry(profile.curveDetail)
      const material = new MeshBasicNodeMaterial
      const porcelain = new Mesh(plate, material)
      const ray = new Raycaster(new Vector3, new Vector3(0, -1, 0))
      const surfaceAt = (x: number, z: number) => {
        ray.ray.origin.set(x, 1, z)
        return ray.intersectObject(porcelain)[0]?.point.y ?? Infinity
      }
      try {
        expect(surfaceAt(0, 0)).toBeCloseTo(plateWell.height, 6)
        for (const id of settings) {
          const model = id === 'pumpkin' ? pumpkin.createModel(profile.curveDetail) : courses[id].model(profile.curveDetail)
          try {
            // Count all submeshes, including garnish, not just the largest mesh of each piece. Only the china is excluded.
            const triangles = model.parts.reduce((sum, {geometry}) => sum + triangleCount(geometry), 0)
            expect(triangles).toBeGreaterThan(0)
            expect(triangles).toBeLessThanOrEqual(quality === 'cinematic' ? 8192 : 2048)
            const [sx, sz] = banquetSettings[id].scale
            let clearance = Infinity
            for (const {geometry} of model.parts) {
              const p = geometry.getAttribute('position')
              for (const attribute of Object.values(geometry.attributes)) {
                expect(attribute.count).toBe(p.count)
                expect(attribute.array.every(Number.isFinite)).toBe(true)
              }
              for (let i = 0; i < p.count; i++) {
                const x = p.getX(i) / sx
                const z = p.getZ(i) / sz
                // Outside the flat well, probe the actual turned shoulder. Missing the plate is a failure too.
                const porcelainY = Math.hypot(x, z) <= plateWell.radius ? plateWell.height : surfaceAt(x, z)
                clearance = Math.min(clearance, plateWell.height + p.getY(i) - porcelainY)
              }
            }
            expect(clearance).toBeCloseTo(0, 5)
          } finally {
            model.dispose()
          }
        }
      } finally {
        plate.dispose()
        material.dispose()
      }
    })
  }
})
