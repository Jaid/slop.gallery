import {expect, test} from 'bun:test'

import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import lodgeInterior from '../../src/lib/gallery/lodgeInterior/layout.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {IndoorLightsNode} from '../../src/lib/materials/lights/index.ts'
import readQueryOverrides from '../../src/lib/queryOverrides.ts'
import cameras from '../../src/rooms/lodge/cameras.ts'
import loadRug from '../../src/rooms/lodge/rug/loadRug.ts'
import {lodgeRugIds, readLodgeRug} from '../../src/rooms/lodge/rug/parameter.ts'
import {collapsedTriangles} from './fixtures/geometry.ts'

const {rug} = lodgeInterior
test('the Lodge rug can be pinned independently of the seed, with Fireweed as the fallback', () => {
  for (const id of lodgeRugIds) {
    const url = `http://localhost/?lodge_rug=${id}`
    expect(readLodgeRug(url)).toBe(id)
    expect(readLodgeRug(`${url}&seed=71`)).toBe(id)
    expect(readQueryOverrides(url)).toEqual(id === 'fireweed' ? undefined : {lodge_rug: id})
  }
  for (const search of ['', '?lodge_rug', '?lodge_rug=', '?lodge_rug=unknown', '?lodge_rug=constructor']) {
    expect(readLodgeRug(search)).toBe('fireweed')
    expect(readQueryOverrides(search)).toBeUndefined()
  }
})
test('the repair keeps the single box and its texture-free indoor material', async () => {
  const study = await loadRug('repair')
  const material = study.material()
  const geometry = study.geometry()
  try {
    expect(triangleCount(geometry)).toBe(12)
    expect(material.lightsNode).toBeInstanceOf(IndoorLightsNode)
    expect(material.colorNode).not.toBeNull()
    expect(material.normalNode).not.toBeNull()
    let textured = false
    material.colorNode!.traverse(node => {
      textured ||= 'isTextureNode' in node
    })
    expect(textured).toBe(false)
  } finally {
    geometry.dispose()
    material.dispose()
  }
})
for (const id of lodgeRugIds) {
  test(`${id} rests on the boards with the same face height and picking coordinates at the rug bookmark`, async () => {
    const study = await loadRug(id)
    const geometry = study.geometry()
    const material = new MeshBasicMaterial
    try {
      for (const attribute of Object.values(geometry.attributes)) {
        expect(attribute.array.every(Number.isFinite)).toBe(true)
      }
      expect(collapsedTriangles(geometry)).toBe(0)
      geometry.computeBoundingBox()
      const {min, max} = geometry.boundingBox!
      expect(min.y).toBeCloseTo(0, 6)
      expect(max.y).toBeCloseTo(rug.thickness, 6)
      expect(min.z + rug.position[2]).toBeGreaterThan(lodgeInterior.walkwayEdge)
      expect(max.z + rug.position[2]).toBeLessThan(lodgeInterior.fireplace.hearth.z - lodgeInterior.fireplace.hearth.size[2] / 2)
      const [width, depth] = rug.size
      const reach = id === 'fireweed' ? 0.1 : 0
      expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(width / 2 + reach)
      expect(Math.max(-min.z, max.z)).toBeLessThanOrEqual(depth / 2)
      if (reach) {
        expect(Math.min(-min.x, max.x)).toBeGreaterThan(width / 2 + 0.05)
      }
      const mesh = new Mesh(geometry, material)
      mesh.position.set(...rug.position)
      mesh.updateMatrixWorld()
      const {position, aim: {yaw, pitch}} = cameras.rug
      const ray = new Raycaster(new Vector3(...position), new Vector3(0, 0, -1).applyAxisAngle(new Vector3(1, 0, 0), pitch).applyAxisAngle(new Vector3(0, 1, 0), yaw))
      const [hit] = ray.intersectObject(mesh)
      expect(hit.distance).toBeCloseTo(2.352, 3)
      expect(hit.point.y).toBeCloseTo(rug.thickness, 6)
      expect(hit.uv!.x).toBeCloseTo(0.1958, 4)
      expect(hit.uv!.y).toBeCloseTo(0.5239, 4)
    } finally {
      geometry.dispose()
      material.dispose()
    }
  })
}
