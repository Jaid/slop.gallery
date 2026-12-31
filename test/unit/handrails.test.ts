import {describe, expect, test} from 'bun:test'

import {Vector3} from 'three/webgpu'

import daisyChain from '../../src/components/SolarStairFlight/daisyChain.ts'
import flower from '../../src/components/SolarStairFlight/flower.ts'
import {fitRails} from '../../src/components/SolarStairFlight/Rail.ts'
import {antechamberStairs} from '../../src/lib/gallery/antechamber.ts'
import {wallFace} from '../../src/lib/gallery/architectureDimensions.ts'
import {hallwayFlights} from '../../src/lib/gallery/hallway.ts'
import metal from '../../src/lib/materials/metals.ts'
import {collapsedTriangles} from './fixtures/geometry.ts'

describe('the handrails of the Hallway and the solar hall', () => {
  for (const flight of [antechamberStairs, ...hallwayFlights]) {
    const wall = flight.width / 2 - wallFace
    test(`up ${flight.room}’s flight ${flight.id}, both rails start in the wall and leave the way free`, () => {
      const rails = fitRails(flight, daisyChain)
      const point = new Vector3
      for (const {geometry} of rails.meshes) {
        expect(collapsedTriangles(geometry)).toBe(0)
        const position = geometry.getAttribute('position')
        for (let i = 0; i < position.count; i++) {
          const off = wall - Math.abs(point.fromBufferAttribute(position, i).z)
          expect(off).toBeGreaterThan(-0.003)
          expect(off).toBeLessThan(0.135)
        }
      }
      for (const {position, radius} of rails.capsules) {
        expect(wall - Math.abs(position.z) + radius).toBeLessThan(0.135)
      }
      rails.dispose()
    })
    test(`up ${flight.room}’s flight ${flight.id}, the daisies stand upright and look the same on both walls instead of mirrored`, () => {
      const rails = fitRails(flight, daisyChain)
      const [finish, drawn] = flower()[1]
      const {geometry} = rails.meshes.find(({material}) => material === metal(finish))!
      const position = geometry.getAttribute('position')
      const count = drawn.getAttribute('position').count
      // two daisies on the left rail, then two on the right one
      expect(position.count).toBe(count * 4)
      const original = new Vector3
      const point = new Vector3
      for (let i = 0; i < count; i += 7) {
        original.fromBufferAttribute(drawn.getAttribute('position'), i)
        for (const [side, start] of [[-1, 0], [1, count * 2]]) {
          point.fromBufferAttribute(position, start + i).multiplyScalar(1000)
          // as seen from the middle of the stairs, in front of the flower, whose middle is 145 mm down the rail
          const seen = new Vector3(point.x - 145, point.y, wall * 1000 - Math.abs(point.z) - 97)
          const upright = seen.applyAxisAngle(new Vector3(1, 0, 0), 0.34).applyAxisAngle(new Vector3(0, 0, 1), Math.atan(flight.grade))
          expect(upright.x * -side).toBeCloseTo(original.x, 2)
          expect(upright.y).toBeCloseTo(original.y, 2)
          expect(upright.z).toBeCloseTo(original.z, 2)
        }
      }
      rails.dispose()
    })
  }
})
