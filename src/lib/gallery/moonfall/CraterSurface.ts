import type {Vec3} from '../types.ts'

import {clamp} from 'math'

import {moonfallCrater} from './config.ts'
import {craterTerrain} from './CraterTerrain.ts'
import DiscTerrainMesh from './DiscTerrainMesh.ts'

/** the plane that fits the crater’s ground best under something lying on it */
export type CraterBed = {
  /** how high the plane lies under the thing’s middle, in the crater’s own frame */
  height: number
  /** which way is up off the plane, of unit length */
  normal: Vec3
  /** how far the ground under the thing rises over the plane at most, in meters */
  rise: number
  /** how far the ground under the thing sinks under the plane at most, in meters */
  sag: number
}

/** how wide the squares are that the triangles are sorted into to be found by a place, in meters */
const cellSize = 0.25
/** the rings a bed is measured on, as shares of its radius, and how many places lie on each, the outer ones turned half a step against the inner ones */
const bedRings = [0.5, 1] as const
const bedSpokes = 8

/**
 * The crater’s ground as it is drawn and collided with: the low-poly mesh over the crater’s height field, which strays from the field by up to `terrainTolerance`. Whatever is laid on the ground asks this mesh where it lies, since the field itself may lie well under or over the triangles there.
 */
export default class CraterSurface extends DiscTerrainMesh {
  /** the triangles reaching into each square of a grid over the crater, by their first index */
  private cells: Array<Array<number>> | undefined
  /** how many squares the grid has along either side */
  private readonly gridSize = Math.ceil(moonfallCrater.radius * 2 / cellSize)

  constructor() {
    const {radius, rimSegments, terrainSpacing, terrainTolerance} = moonfallCrater
    // Vertices concentrate where the relief needs them instead of on a dense polar grid.
    super({
      radius,
      rimSegments,
      tolerance: terrainTolerance,
      spacing: terrainSpacing,
      maxVertices: 6000,
      height: (x, z) => craterTerrain.height(x, z),
    })
  }

  /**
   * The plane that fits the ground best within `radius` meters round the place, by least squares over the place itself and two rings round it, and how far the ground strays from it there. Undefined where the footprint reaches past the crater’s edge.
   */
  bed(x: number, z: number, radius: number): CraterBed | undefined {
    const middle = this.heightAt(x, z)
    if (middle === undefined) {
      return
    }
    const places: Array<readonly [dx: number, dz: number, height: number]> = [[0, 0, middle]]
    for (const [ring, share] of bedRings.entries()) {
      for (let spoke = 0; spoke < bedSpokes; spoke++) {
        const angle = (spoke + ring / 2) * 2 * Math.PI / bedSpokes
        const dx = Math.cos(angle) * radius * share
        const dz = Math.sin(angle) * radius * share
        const height = this.heightAt(x + dx, z + dz)
        if (height === undefined) {
          return
        }
        places.push([dx, dz, height])
      }
    }
    // The places lie evenly round the middle, so the plane’s height and its two slopes don’t depend on each other.
    const height = places.reduce((sum, [, , y]) => sum + y, 0) / places.length
    const spread = places.reduce((sum, [dx]) => sum + dx * dx, 0)
    const slopeX = places.reduce((sum, [dx, , y]) => sum + dx * y, 0) / spread
    const slopeZ = places.reduce((sum, [, dz, y]) => sum + dz * y, 0) / spread
    const strays = places.map(([dx, dz, y]) => y - height - slopeX * dx - slopeZ * dz)
    const length = Math.hypot(slopeX, 1, slopeZ)
    return {
      height,
      normal: [-slopeX / length, 1 / length, -slopeZ / length],
      rise: Math.max(...strays),
      sag: -Math.min(...strays),
    }
  }

  /**
   * Where something small could lie flat: the triangles that slope by at most `steepest` radians and are large enough to hold a circle of `radius` meters, seen from above, each by the middle of the largest circle it holds.
   */
  flats(steepest: number, radius: number) {
    const {indices, positions} = this
    const middles: Array<readonly [x: number, z: number]> = []
    for (let triangle = 0; triangle < indices.length; triangle += 3) {
      const [a, b, c] = [indices[triangle] * 3, indices[triangle + 1] * 3, indices[triangle + 2] * 3]
      const [ax, ay, az] = [positions[a], positions[a + 1], positions[a + 2]]
      const [abX, abY, abZ] = [positions[b] - ax, positions[b + 1] - ay, positions[b + 2] - az]
      const [acX, acY, acZ] = [positions[c] - ax, positions[c + 1] - ay, positions[c + 2] - az]
      // twice its area seen from above, and the length of its normal
      const level = Math.abs(abZ * acX - abX * acZ)
      const whole = Math.hypot(abY * acZ - abZ * acY, level, abX * acY - abY * acX)
      if (level < whole * Math.cos(steepest)) {
        continue
      }
      // Every corner counts by the length of the side across from it.
      const [sideA, sideB, sideC] = [Math.hypot(abX - acX, abZ - acZ), Math.hypot(acX, acZ), Math.hypot(abX, abZ)]
      const around = sideA + sideB + sideC
      if (level / around >= radius) {
        middles.push([ax + (sideB * abX + sideC * acX) / around, az + (sideB * abZ + sideC * acZ) / around])
      }
    }
    return middles
  }

  /** How high the mesh lies at the place, in the crater’s own frame, or undefined outside its rim. */
  heightAt(x: number, z: number) {
    const {positions} = this
    for (const triangle of this.trianglesAt(x, z)) {
      const [a, b, c] = [this.indices[triangle] * 3, this.indices[triangle + 1] * 3, this.indices[triangle + 2] * 3]
      const [ax, az] = [positions[a] - x, positions[a + 2] - z]
      const [bx, bz] = [positions[b] - x, positions[b + 2] - z]
      const [cx, cz] = [positions[c] - x, positions[c + 2] - z]
      // twice the areas of the three triangles the place makes with each edge, all of one sign inside
      const weightA = bx * cz - bz * cx
      const weightB = cx * az - cz * ax
      const weightC = ax * bz - az * bx
      const area = weightA + weightB + weightC
      if (area === 0 || Math.min(weightA, weightB, weightC) < 0 && Math.max(weightA, weightB, weightC) > 0) {
        continue
      }
      return (weightA * positions[a + 1] + weightB * positions[b + 1] + weightC * positions[c + 1]) / area
    }
  }

  /** The row or column of the grid a coordinate lies in. */
  private cellOf(coordinate: number) {
    return clamp(Math.floor((coordinate + moonfallCrater.radius) / cellSize), 0, this.gridSize - 1)
  }

  /** The triangles that may hold the place, by their first index. */
  private trianglesAt(x: number, z: number): ReadonlyArray<number> {
    const {gridSize} = this
    if (!this.cells) {
      const {indices, positions} = this
      this.cells = Array.from({length: gridSize ** 2}, () => [])
      for (let triangle = 0; triangle < indices.length; triangle += 3) {
        const [a, b, c] = [indices[triangle] * 3, indices[triangle + 1] * 3, indices[triangle + 2] * 3]
        const lastRow = this.cellOf(Math.max(positions[a + 2], positions[b + 2], positions[c + 2]))
        const lastColumn = this.cellOf(Math.max(positions[a], positions[b], positions[c]))
        for (let row = this.cellOf(Math.min(positions[a + 2], positions[b + 2], positions[c + 2])); row <= lastRow; row++) {
          for (let column = this.cellOf(Math.min(positions[a], positions[b], positions[c])); column <= lastColumn; column++) {
            this.cells[row * gridSize + column].push(triangle)
          }
        }
      }
    }
    if (Math.abs(x) > moonfallCrater.radius || Math.abs(z) > moonfallCrater.radius) {
      return []
    }
    return this.cells[this.cellOf(z) * gridSize + this.cellOf(x)]
  }
}

let surface: CraterSurface | undefined

/** The crater’s one surface, built when first asked for: its geometry and whatever lies on it share it. */
export function craterSurface() {
  surface ??= new CraterSurface
  return surface
}
