import type {BufferGeometry} from 'three/webgpu'

import {clamp} from 'math'
import {BoxGeometry, Float32BufferAttribute, Vector3} from 'three/webgpu'

import splitPolygon from './splitPolygon.ts'

/** how far past an end of its run a vertex still counts as lying on it, as positions are single precision */
const runTolerance = 1e-5
/** Bend local X around a vertical axis at Z = radius, preserving sharp profile edges. Past either end of its `run` along X, it goes straight on. */
export function bendGeometry(geometry: BufferGeometry, radius: number, [from, to]: readonly [number, number] = [-Infinity, Infinity]) {
  const positions = geometry.getAttribute('position')
  const normals = geometry.getAttribute('normal')
  const normal = new Vector3
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const bent = x < from - runTolerance || x > to + runTolerance ? clamp(x, from, to) : x
    const past = x - bent
    const angle = bent / radius
    const depth = positions.getZ(i)
    const sin = Math.sin(angle)
    const cos = Math.cos(angle)
    positions.setXYZ(i, (radius - depth) * sin + past * cos, positions.getY(i), radius - (radius - depth) * cos + past * sin)
    // Inverse-transpose of the bend Jacobian, not averaged triangle normals:
    // smooth around the bend, hard at the edges and tangent at both joins.
    normal.fromBufferAttribute(normals, i)
    if (!past) {
      normal.x /= 1 - depth / radius
    }
    normals.setXYZ(i, normal.x * cos - normal.z * sin, normal.y, normal.x * sin + normal.z * cos)
    normal.fromBufferAttribute(normals, i).normalize()
    normals.setXYZ(i, normal.x, normal.y, normal.z)
  }
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

/** the finest and the coarsest a curve cut to a tolerance turns from facet to facet, in radians: never finer than the 1/32 radian curves are cut into without one, and never so coarse that its smooth normals bend visibly across a facet */
const toleratedTurn = [1 / 32, 1 / 8] as const

/**
 * How many straight facets a curve of `width` meters along a circle of `radius` is cut into: one every 1/32 radian, or with a `tolerance`, as few as keep each facet’s middle within that many meters of the curve, an edge of length l on radius r standing l² / 8r off, between {@link toleratedTurn}.
 */
export function curveSegments(width: number, radius: number, tolerance?: number) {
  if (tolerance === undefined) {
    return Math.max(1, Math.ceil(Math.abs(width / radius) * 32))
  }
  if (!(tolerance > 0)) {
    throw new RangeError('A curve’s tolerance needs to be positive.')
  }
  const turn = clamp(Math.sqrt(8 * tolerance / Math.abs(radius)), toleratedTurn[0], toleratedTurn[1])
  return Math.max(1, Math.ceil(Math.abs(width / radius) / turn - 1e-9))
}

/** How many facets a curved wall is cut into along its whole width, see {@link curveSegments}, or 1 for a flat one. */
export function wallCurveSegments(wall: {
  curveRadius?: number
  curveTolerance?: number
  width: number
}) {
  return wall.curveRadius ? curveSegments(wall.width, wall.curveRadius, wall.curveTolerance) : 1
}

/**
 * Splits every triangle where it crosses one of the planes x = `origin` + k · `step` or x = one of the `extra` planes, in place, so that {@link bendGeometry} curves long faces, like those CSG leaves beside an opening, instead of leaving them straight chords.
 * Every attribute is interpolated along the cut edges, normals renormalized; the result is indexed anew, without groups.
 */
export function sliceAlongX(geometry: BufferGeometry, step: number, origin = 0, extra: ReadonlyArray<number> = []) {
  return sliceGeometry(geometry, 0, extra, {
    origin,
    step,
  })
}

/** Cuts the drawn triangles at the given coordinates along an axis, optionally also at regular intervals. The result is indexed anew, without groups. */
export function sliceGeometry(geometry: BufferGeometry, axis: 0 | 1 | 2, extra: ReadonlyArray<number>, repeat?: {
  origin: number
  step: number
}) {
  const names = Object.keys(geometry.attributes)
  const sources = names.map(name => geometry.getAttribute(name))
  const offsets = sources.map((_, index) => sources.slice(0, index).reduce((sum, attribute) => sum + attribute.itemSize, 0))
  const coordinate = offsets[names.indexOf('position')] + axis
  const normal = names.indexOf('normal')
  const outputs = sources.map((): Array<number> => [])
  const index = geometry.getIndex()
  const {start, count} = geometry.drawRange
  const end = Math.min(start + count, index ? index.count : sources[0].count)
  type Vertex = Array<number>
  const read = (corner: number): Vertex => {
    const vertex = index ? index.getX(corner) : corner
    return sources.flatMap(attribute => Array.from({length: attribute.itemSize}, (_, component) => attribute.getComponent(vertex, component)))
  }
  // Corners with equal attributes, like a cut shared by both sides of its plane, share one vertex.
  const indices: Array<number> = []
  const known = new Map<string, number>
  const add = (vertex: Vertex) => {
    const key = vertex.join()
    let added = known.get(key)
    if (added === undefined) {
      added = known.size
      known.set(key, added)
      for (const [attribute, output] of outputs.entries()) {
        const values = vertex.slice(offsets[attribute], offsets[attribute] + sources[attribute].itemSize)
        const length = attribute === normal ? Math.hypot(...values) || 1 : 1
        output.push(...values.map(value => value / length))
      }
    }
    return added
  }
  const emit = (polygon: ReadonlyArray<Vertex>) => {
    for (let i = 1; i < polygon.length - 1; i++) {
      indices.push(...[polygon[0], polygon[i], polygon[i + 1]].map(add))
    }
  }
  // Positions are single precision: a vertex meant to lie on a plane, like one of a part built with stations on it, lies up to a few micrometers off it at the walls’ widths, which a finer tolerance cut again into slivers that broke the colliders’ edge repair.
  const tolerance = 1e-5
  for (let corner = start; corner < end; corner += 3) {
    let polygon = [read(corner), read(corner + 1), read(corner + 2)]
    const values = polygon.map(vertex => vertex[coordinate])
    const low = Math.min(...values) + tolerance
    const high = Math.max(...values) - tolerance
    const planes: Array<number> = []
    if (repeat) {
      const {origin, step} = repeat
      for (let k = Math.ceil((low - origin) / step); origin + k * step < high; k++) {
        if (origin + k * step > low) {
          planes.push(origin + k * step)
        }
      }
    }
    for (const plane of extra) {
      if (plane > low && plane < high && planes.every(other => Math.abs(other - plane) > tolerance)) {
        planes.push(plane)
      }
    }
    planes.sort((a, b) => a - b)
    for (const plane of planes) {
      const [below, above] = splitPolygon(polygon, vertex => vertex[coordinate] - plane, (a, b, t) => {
        const cut = a.map((value, component) => value + (b[component] - value) * t)
        cut[coordinate] = plane
        return cut
      })
      if (below.length >= 3) {
        emit(below)
      }
      polygon = above
    }
    if (polygon.length >= 3) {
      emit(polygon)
    }
  }
  // The counts of groups and the draw range would leave out the triangles the cuts add.
  geometry.clearGroups()
  geometry.setDrawRange(0, Infinity)
  for (const [i, name] of names.entries()) {
    geometry.setAttribute(name, new Float32BufferAttribute(outputs[i], sources[i].itemSize))
  }
  geometry.setIndex(indices)
  return geometry
}

/** A closed, rectangular-section circular beam; signed radius selects the bend direction. */
export default class CurvedBoxGeometry extends BoxGeometry {
  constructor(width: number, height: number, depth: number, radius: number) {
    if (![width, height, depth, radius].every(Number.isFinite) || Math.min(width, height, depth) <= 0 || Math.abs(radius) <= depth / 2 || width / Math.abs(radius) > Math.PI * 2) {
      throw new RangeError('A curved box needs positive dimensions, a radius outside its section and at most one revolution.')
    }
    super(width, height, depth, curveSegments(width, radius))
    bendGeometry(this, radius)
  }
}
