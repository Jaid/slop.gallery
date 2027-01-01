import type {Point} from '../../src/rooms/lodge/carpets/lib/SquaredPaper.ts'

import {afterAll, describe, expect, test} from 'bun:test'

import {DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import lodgeInterior from '../../src/lib/gallery/lodgeInterior/layout.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {IndoorLightsNode} from '../../src/lib/materials/lights/index.ts'
import readQueryOverrides, {queryParameters} from '../../src/lib/queryOverrides.ts'
import {dyeAt, columns as kilimColumns, rows as kilimRows} from '../../src/rooms/lodge/carpets/heirloom/drawing.ts'
import drawHeriz, {columns as herizColumns, rows as herizRows} from '../../src/rooms/lodge/carpets/heriz/drawing.ts'
import {loadCarpet} from '../../src/rooms/lodge/carpets/index.ts'
import {carpetIds} from '../../src/rooms/lodge/carpets/lib/carpetIds.ts'
import seatFeet from '../../src/rooms/lodge/carpets/lib/feet.ts'
import {lodgeCarpetId, readCarpet} from '../../src/rooms/lodge/carpets/lib/forcedCarpet.ts'
import layLogs, {carpetSize} from '../../src/rooms/lodge/carpets/log-cabin/blocks.ts'
import lozengePattern from '../../src/rooms/lodge/carpets/lozenge/pattern.ts'
import contours, {signedArea} from '../../src/rooms/lodge/carpets/trail-map/contours.ts'
import {collapsedTriangles} from './fixtures/geometry.ts'

const {rug} = lodgeInterior
const plain = new MeshBasicMaterial({side: DoubleSide})
const carpets = await Promise.all(carpetIds.map(async id => {
  const carpet = await loadCarpet(id)
  return {
    carpet,
    geometry: carpet.createGeometry(),
    id,
  }
}))
afterAll(() => {
  plain.dispose()
  for (const {geometry} of carpets) {
    geometry.dispose()
  }
})
describe('?carpet', () => {
  test('lays any carpet there is', () => {
    expect(queryParameters).toContain('carpet')
    for (const id of carpetIds) {
      const url = `http://localhost/?carpet=${id}`
      expect(readCarpet(url)).toBe(id)
      expect(readQueryOverrides(url)).toEqual({carpet: id})
    }
  })
  test('ignores ids no carpet has, which leaves the repaired original on the floor', () => {
    for (const query of ['', '?carpet', '?carpet=', '?carpet=unknown', '?carpet=constructor', '?carpet=toString', '?carpet=Heriz']) {
      const url = `http://localhost/${query}`
      expect(readCarpet(url)).toBe('')
      expect(readQueryOverrides(url)).toBeUndefined()
    }
    expect(lodgeCarpetId).toBe('lozenge')
  })
})
describe.each(carpets)('the $id carpet', ({carpet, geometry, id}) => {
  test('has a title of its own', () => {
    expect(carpets.filter(other => other.carpet.title === carpet.title)).toHaveLength(1)
  })
  test('lies on the boards, in front of the hearth and clear of the walkway', () => {
    for (const attribute of Object.values(geometry.attributes)) {
      expect(attribute.array.every(Number.isFinite)).toBe(true)
    }
    geometry.computeBoundingBox()
    const {min, max} = geometry.boundingBox!
    expect(min.y).toBeGreaterThanOrEqual(-1e-6)
    expect(min.y).toBeLessThan(0.002)
    expect(max.y).toBeLessThan(0.035)
    const {hearth} = lodgeInterior.fireplace
    expect(rug.position[2] + max.z).toBeLessThan(hearth.z - hearth.size[2] / 2)
    expect(rug.position[2] + min.z).toBeGreaterThan(lodgeInterior.walkwayEdge)
  })
  test('faces up all over, without holes or collapsed triangles', () => {
    expect(collapsedTriangles(geometry)).toBe(0)
    const normals = geometry.getAttribute('normal')
    for (let index = 0; index < normals.count; index++) {
      // Only the original’s box has an underside.
      expect(normals.getY(index)).toBeGreaterThanOrEqual(triangleCount(geometry) === 12 ? -1 : 0)
    }
    const mesh = new Mesh(geometry, plain)
    const down = new Vector3(0, -1, 0)
    for (let x = -1.55; x <= 1.55; x += 0.155) {
      for (let z = -1.05; z <= 1.05; z += 0.15) {
        // The map has no corners.
        if (id === 'trail-map' && (x / 1.65) ** 4 + (z / 1.2) ** 4 > 1) {
          continue
        }
        const ray = new Raycaster(new Vector3(x + 0.0013, 1, z + 0.0017), down)
        const [hit] = ray.intersectObject(mesh)
        expect(hit, `${x}, ${z}`).toBeDefined()
        expect(hit.point.y).toBeGreaterThan(0.003)
        expect(hit.face!.normal.y).toBeGreaterThan(0)
      }
    }
  })
})
test('the repaired kilim builds its material without a page, lit like the rest of the Lodge', async () => {
  const carpet = await loadCarpet('lozenge')
  const material = carpet.createMaterial()
  let released = 0
  material.addEventListener('dispose', () => released++)
  expect(material.lightsNode).toBeInstanceOf(IndoorLightsNode)
  expect(material.colorNode).not.toBeNull()
  expect(material.normalNode).not.toBeNull()
  material.dispose()
  expect(released).toBe(1)
})
test('every carpet owns the textures it reads and lets go of them', () => {
  for (const {carpet, id} of carpets) {
    const material = carpet.createMaterial() as ReturnType<typeof carpet.createMaterial> & {textures: ReadonlyArray<{addEventListener: (type: 'dispose', listener: () => void) => void}>}
    let released = 0
    for (const texture of material.textures) {
      texture.addEventListener('dispose', () => released++)
    }
    expect(material.textures.length, id).toBeGreaterThan(0)
    expect(material.lightsNode, id).toBeInstanceOf(IndoorLightsNode)
    material.dispose()
    expect(released, id).toBe(material.textures.length)
  }
})
test('the border of the repaired kilim holds whole diamonds between those on its corners', () => {
  const {border: {band, chains, inset, reach}, latches, medallion} = lozengePattern
  for (const [side, {count, half, period}] of chains.entries()) {
    expect(Number.isInteger(count)).toBe(true)
    expect(count * period).toBeCloseTo(half * 2, 10)
    // The chain ends where the corner’s diamond begins.
    expect(half + reach).toBeCloseTo(rug.size[side] / 2 - inset, 10)
    expect(period).toBeWithin(0.18, 0.22)
  }
  expect(reach * 2).toBeLessThan(band[1] - band[0])
  expect(latches.period * latches.count).toBeCloseTo(medallion[0], 10)
})
test('the corner of the heirloom’s border looks the same from both sides of its miter', () => {
  for (let a = 1; a <= 62; a++) {
    for (let b = 1; b <= 62; b++) {
      expect(dyeAt(kilimColumns - a, kilimRows - b)).toBe(dyeAt(kilimColumns - b, kilimRows - a))
    }
  }
})
test('the Heriz fills its whole chart with a limited set of dyes', () => {
  const paper = drawHeriz()
  const dyes = new Set<number>
  for (let row = 0; row < herizRows; row++) {
    for (let column = 0; column < herizColumns; column++) {
      dyes.add(paper.at(column, row))
    }
  }
  expect(dyes.size).toBeWithin(8, 13)
})
test('the strips of the quilt cover it exactly once', () => {
  const strips = layLogs()
  const area = strips.reduce((sum, {size: [width, depth]}) => sum + width * depth, 0)
  expect(area).toBeCloseTo(carpetSize[0] * carpetSize[1], 8)
  for (const [index, {position: [x, z], size: [width, depth]}] of strips.entries()) {
    const overlapping = strips.slice(index + 1).some(other => Math.abs(other.position[0] - x) < (other.size[0] + width) / 2 - 1e-9 && Math.abs(other.position[1] - z) < (other.size[1] + depth) / 2 - 1e-9)
    expect(overlapping).toBe(false)
  }
})
test('contours close round hills and run the other way round hollows', () => {
  const columns = 41
  const hill = Float32Array.from({length: columns * columns}, (_, index) => {
    const distance = Math.hypot(index % columns - 20, Math.floor(index / columns) - 20) / 20
    // a crater: high on its rim, low in its middle and outside
    return 1 - Math.abs(distance - 0.5) * 3
  })
  const areas = contours(hill, columns, 0.4, {
    cell: 0.05,
    origin: [-1, -1] satisfies Point,
  }).map(signedArea).toSorted((a, b) => a - b)
  expect(areas).toHaveLength(2)
  expect(areas[0]).toBeCloseTo(-Math.PI * 0.3 ** 2, 1)
  expect(areas[1]).toBeCloseTo(Math.PI * 0.7 ** 2, 1)
})
test('the pile gives way where the feet of the seats stand', () => {
  const feet = seatFeet()
  expect(feet).toHaveLength(12)
  const onCarpet = feet.filter(({x, z}) => Math.abs(x) < rug.size[0] / 2 && Math.abs(z) < rug.size[1] / 2)
  // the sofa’s front feet and one or more of each armchair
  expect(onCarpet.length).toBeGreaterThanOrEqual(4)
  for (const {x, z} of onCarpet) {
    expect(onCarpet.some(other => Math.abs(other.x + x) < 1e-9 && Math.abs(other.z - z) < 1e-9)).toBe(true)
  }
})
