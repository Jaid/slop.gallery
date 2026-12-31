import type {Vec3} from '../../src/lib/gallery/types.ts'

import {describe, expect, test} from 'bun:test'

import hsl from 'okhsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three/webgpu'

import BroadloomGeometry, {nosing} from '../../src/components/Broadloom/BroadloomGeometry.ts'
import parts from '../../src/components/Broadloom/parts.ts'
import Saddles from '../../src/components/Broadloom/Saddles.ts'
import {antechamberStairs, antechamberZ, stairHalls} from '../../src/lib/gallery/antechamber.ts'
import {hallwayFlights} from '../../src/lib/gallery/hallway.ts'
import {hallwayCarpet, hallwayCarpetColor, hallwayCarpetRandom, hallwayCarpetSpread} from '../../src/lib/gallery/hallwayCarpet.ts'
import {rollHslShift} from '../../src/lib/seededHsl.ts'
import gallery from '../../src/worlds/gallery/index.ts'
import {collapsedTriangles} from './fixtures/geometry.ts'

const runs = parts.hallway.floors
const flights = Object.values(parts).flatMap(part => part.flights)
const down = new Vector3(0, -1, 0)
describe('the Hallway’s carpet', () => {
  // what both rooms draw of it as one
  const carpet = new Mesh(mergeGeometries(Object.values(parts).map(part => new BroadloomGeometry(part))), new MeshBasicMaterial)
  const ray = new Raycaster
  const cast = (from: Vector3, direction: Vector3, reach: number) => {
    ray.set(from, direction)
    ray.far = reach
    return ray.intersectObject(carpet)
  }
  test('covers every floor right up to its corners', () => {
    for (const {center: [cx, cz], size: [width, depth], floorY} of runs) {
      for (const dx of [-1, 0, 1]) {
        for (const dz of [-1, 0, 1]) {
          const [hit] = cast(new Vector3(cx + dx * (width / 2 - 0.001), floorY + 0.1, cz + dz * (depth / 2 - 0.001)), down, 0.2)
          expect(hit.point.y).toBeCloseTo(floorY, 5)
        }
      }
    }
  })
  test('covers every tread on its collider and every riser just in front of it, wall to wall', () => {
    expect(collapsedTriangles(carpet.geometry)).toBe(0)
    for (const {blocks, heading: [hx, hz], rise, run, width} of flights) {
      const uphill = new Vector3(-hx, 0, -hz)
      for (const {position: [x, , z], top, tread} of blocks) {
        for (const side of [-1, 0, 1]) {
          const across = side * (width / 2 - 0.001)
          const [atX, atZ] = [x - hz * across, z + hx * across]
          expect(cast(new Vector3(atX, top + 0.05, atZ), down, 0.1)[0].point.y).toBeCloseTo(top, 5)
          if (!tread) {
            continue
          }
          // from the middle of the tread toward the riser behind it, from its foot up to right under the nosing
          for (const height of [0.01, rise / 2, rise - nosing - 0.002]) {
            const [hit] = cast(new Vector3(atX, top + height, atZ), uphill, run)
            expect(hit.distance).toBeCloseTo(run / 2 - nosing, 5)
            expect(hit.face!.normal.dot(uphill)).toBeCloseTo(-1, 5)
          }
        }
      }
    }
  })
  test('runs on over every join without a break in its pile or shade, but for the edge under the last riser of a flight', () => {
    const {position, cloth, normal, shade} = carpet.geometry.attributes
    const point = new Vector3
    const joints = new Map<string, Array<number>>
    for (let i = 0; i < position.count; i++) {
      const {x, y, z} = point.fromBufferAttribute(position, i)
      const key = [x, y, z].map(value => value.toFixed(4)).join()
      joints.getOrInsertComputed(key, () => []).push(i)
    }
    const cut = new Set<string>
    let matches = 0
    for (const [first, ...others] of joints.values()) {
      for (const other of others) {
        matches++
        expect(Math.abs(shade.getX(first) - shade.getX(other))).toBeLessThan(0.02)
        if (!(Math.hypot(cloth.getX(first) - cloth.getX(other), cloth.getY(first) - cloth.getY(other)) > 1e-3)) {
          continue
        }
        // One side of it lies level, the other stands upright.
        expect(Math.abs(normal.getY(first) - normal.getY(other))).toBeCloseTo(1, 5)
        cut.add(position.getY(first).toFixed(4))
      }
    }
    expect(matches).toBeGreaterThan(100)
    expect(cut).toEqual(new Set(hallwayFlights.map(({end}) => end[1].toFixed(4))))
  })
  test('is cut the same on either side of every join, so its shade doesn’t tear between the cuts, even in the arch narrower than the flight down from it', () => {
    const floors = new BroadloomGeometry({
      floors: runs,
      flights: [],
    })
    let cuts = 0
    for (const flight of flights) {
      const {start, end, heading: [hx, hz], width} = flight
      const steps = new BroadloomGeometry({
        floors: [],
        flights: [flight],
      })
      for (const [x, y, z] of [start, end]) {
        /** where the vertices on the line across this end of the flight lie along it, in tenths of a millimeter */
        const across = ({attributes: {position}}: BroadloomGeometry) => {
          const places = new Set<number>
          for (let i = 0; i < position.count; i++) {
            const [dx, dy, dz] = [position.getX(i) - x, position.getY(i) - y, position.getZ(i) - z]
            const side = dz * hx - dx * hz
            if (Math.abs(dy) < 1e-4 && Math.abs(dx * hx + dz * hz) < 1e-4 && Math.abs(side) < width / 2 + 1e-4) {
              places.add(Math.round(side * 10_000))
            }
          }
          return places
        }
        const floorCuts = across(floors)
        expect(floorCuts.difference(across(steps))).toEqual(new Set)
        cuts += floorCuts.size
      }
    }
    expect(cuts).toBeGreaterThan(50)
  })
  test('sounds like wool on the floors and on the stairs, down to the pavement of the solar hall', () => {
    for (const {center: [x, z], floorY} of runs) {
      expect(gallery.groundSurface('hallway', [x, floorY, z])).toBe('fabric')
    }
    for (const {blocks} of hallwayFlights) {
      for (const {position: [x, , z], top} of blocks) {
        expect(gallery.groundSurface('hallway', [x, top, z])).toBe('fabric')
      }
    }
    for (const {position: [x, , z], top} of antechamberStairs.blocks) {
      expect(gallery.groundSurface('antechamber', [x, top, z])).toBe('fabric')
    }
    const [footX, footY, footZ] = antechamberStairs.end
    for (const [x, z] of [[footX, footZ - 0.05], stairHalls.west.center, [0, antechamberZ]]) {
      expect(gallery.groundSurface('antechamber', [x, footY, z])).toBe('generic')
    }
  })
})
test('brass holds the carpet down wherever it meets stone, two millimeters high, but not in the arch it runs on through', () => {
  const thresholds = Object.values(parts).flatMap(part => part.thresholds)
  const brass = new Mesh(new Saddles(thresholds), new MeshBasicMaterial)
  const over = ([x, floorY, z]: Vec3) => {
    const ray = new Raycaster(new Vector3(x, floorY + 0.1, z), down, 0, 0.2)
    return ray.intersectObject(brass).map(({point}) => point.y - floorY)
  }
  for (const {middle: [x, floorY, z], width} of thresholds) {
    for (const side of [-0.5, 0, 0.5]) {
      expect(over([x + side * width, floorY, z])[0]).toBeCloseTo(0.002, 5)
    }
  }
  expect(over(antechamberStairs.start)).toBeEmpty()
})
test('every game dyes the carpet in a hue from anywhere round the circle, except for the default one', () => {
  expect(hallwayCarpet(0)).toBe(hsl.integer(hallwayCarpetColor))
  const dyes = new Set<number>
  const sectors = new Set<number>
  for (let seed = 1; seed <= 100; seed++) {
    const [hue, saturation, lightness] = rollHslShift(hallwayCarpetRandom(seed), hallwayCarpetSpread)
    expect(Math.abs(hue)).toBeLessThanOrEqual(hallwayCarpetSpread.hue)
    expect(Math.abs(lightness)).toBeLessThanOrEqual(hallwayCarpetSpread.lightness)
    expect(saturation).toBe(0)
    dyes.add(hallwayCarpet(seed))
    sectors.add(Math.floor(hue / 30))
  }
  expect(dyes.size).toBeGreaterThan(95)
  expect(sectors.size).toBe(12)
})
