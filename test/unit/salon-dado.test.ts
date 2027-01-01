import {afterAll, describe, expect, test} from 'bun:test'

import {Box3} from 'three/webgpu'

import {wallFace} from '../../src/lib/gallery/architectureDimensions.ts'
import {pompeianFresco} from '../../src/lib/gallery/fresco.ts'
import {salonWainscot} from '../../src/lib/gallery/salon.ts'
import {triangleCount} from '../../src/lib/geometry.ts'
import {bandsOf} from '../../src/lib/materials/salon/wallLayout.ts'
import {slotFrame} from '../../src/lib/placement/portraitSlots.ts'
import {wallCoordinates} from '../../src/lib/placement/wallGeometry.ts'
import DadoGeometry from '../../src/rooms/salon/components/SalonDado/DadoGeometry.ts'
import slots from '../../src/rooms/salon/slots.ts'
import salonWalls from '../../src/rooms/salon/walls.ts'
import walls from './fixtures/gallery.ts'
import {collapsedTriangles} from './fixtures/geometry.ts'

test('no black band of the Salon’s fresco runs behind a work, and each of the five on the east wall hangs in a bay of its own', () => {
  const bays = new Set<number>
  for (const [id, {area, position, ratio, wallId}] of Object.entries(slots)) {
    const bands = bandsOf(wallId as keyof typeof salonWalls)
    const at = wallCoordinates(salonWalls[wallId as keyof typeof salonWalls], position)
    const half = slotFrame(ratio, area).width / 2
    for (const band of bands.flatMap(place => [-place, place])) {
      expect(Math.abs(at - band), id).toBeGreaterThan(half + pompeianFresco.band / 2)
    }
    if (wallId === 'east') {
      bays.add(bands.flatMap(place => [-place, place]).filter(place => place < at).length)
    }
  }
  expect(bays.size).toBe(5)
})
describe('the Salon’s dado', () => {
  const dado = new DadoGeometry(walls.filter(wall => wall.room === 'salon' && wall.center[1] === 0))
  afterAll(() => {
    dado.dispose()
  })
  test('has no gaps to its corners, no collapsed triangles and numbers only', () => {
    for (const geometry of [dado.marble, dado.rail]) {
      for (const attribute of Object.values(geometry.attributes)) {
        expect(attribute.array.every(Number.isFinite)).toBe(true)
      }
      expect(collapsedTriangles(geometry)).toBe(0)
      expect(triangleCount(geometry)).toBeGreaterThan(20)
    }
    const {north, east} = salonWalls
    const room = walls.find(wall => wall.id === 'salon-north')!.center[0]
    for (const geometry of [dado.marble, dado.rail]) {
      const {min, max} = (new Box3).setFromBufferAttribute(geometry.getAttribute('position') as never)
      expect(max.x - min.x).toBeCloseTo(north.width - 2 * wallFace, 5)
      expect((max.x + min.x) / 2).toBeCloseTo(room, 5)
      expect(max.z - min.z).toBeCloseTo(east.width - 2 * wallFace, 5)
    }
  })
  test('stays within the heights and depths of the wainscot, tablets and rail facing into the room', () => {
    const {bottom, railBottom, railDepth, railHeight} = salonWainscot
    const heights = (geometry: typeof dado.rail) => {
      geometry.computeBoundingBox()
      return [geometry.boundingBox!.min.y, geometry.boundingBox!.max.y]
    }
    expect(heights(dado.marble)[0]).toBeCloseTo(bottom, 6)
    expect(heights(dado.marble)[1]).toBeCloseTo(railBottom, 6)
    expect(heights(dado.rail)[0]).toBeCloseTo(railBottom, 6)
    expect(heights(dado.rail)[1]).toBeCloseTo(railBottom + railHeight, 6)
    const north = walls.find(wall => wall.id === 'salon-north')!
    const position = dado.rail.getAttribute('position')
    const normal = dado.rail.getAttribute('normal')
    for (let i = 0; i < position.count; i++) {
      const depth = position.getZ(i) - north.center[2] - wallFace
      // the rail along the north wall, away from its corners
      if (!(depth < railDepth + 1e-6 && Math.abs(position.getX(i) - north.center[0]) < 3)) {
        continue
      }
      expect(depth).toBeGreaterThan(-1e-6)
      expect(normal.getZ(i)).toBeGreaterThan(-0.2)
    }
  })
})
