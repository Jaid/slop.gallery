import type {BufferGeometry, TypedArray} from 'three/webgpu'

import {BufferAttribute, Vector3} from 'three/webgpu'

export {mergeParts} from 'knot-materials/mergeParts.ts'

/** a point in a plane */
type Point = readonly [x: number, y: number]

/** triangles under a square micrometer count as having no area: collapsed to a line or a point, like the ones a lathe leaves round a pole, a sheet where it closes to a tip or two rings of a body laid in one place */
export const leastTriangleArea = 1e-12
const cornerA = new Vector3
const cornerB = new Vector3
const cornerC = new Vector3

/** Model triangles, counted once per mesh – not multiplied by shadows or material sides. */
export function triangleCount(geometry: BufferGeometry | null) {
  if (!geometry) {
    return 0
  }
  if (geometry.index) {
    return geometry.index.count / 3
  }
  return geometry.hasAttribute('position') ? geometry.getAttribute('position').count / 3 : 0
}

/**
 * Drops the triangles `hidden` tells by their corners from the geometry, in place: what of a part nothing can see, like the lid of an extrusion standing on something. Every attribute loses the points no triangle is left of, and the triangles left keep theirs as they were, shading and all. Its groups, which no longer fit, are cleared.
 */
export function dropTriangles<T extends BufferGeometry>(geometry: T, hidden: (a: Vector3, b: Vector3, c: Vector3) => boolean): T {
  const position = geometry.getAttribute('position')
  const {index} = geometry
  const count = index ? index.count : position.count
  const kept: Array<number> = []
  for (let corner = 0; corner < count; corner += 3) {
    const corners = [0, 1, 2].map(offset => (index ? index.getX(corner + offset) : corner + offset))
    if (!hidden(cornerA.fromBufferAttribute(position, corners[0]), cornerB.fromBufferAttribute(position, corners[1]), cornerC.fromBufferAttribute(position, corners[2]))) {
      kept.push(...corners)
    }
  }
  if (kept.length === count) {
    return geometry
  }
  // The points still in use, in their order: every corner left without an index, or whatever the index left still names.
  const points = index ? [...new Set(kept)].toSorted((a, b) => a - b) : kept
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const {array, itemSize, normalized} = attribute as BufferAttribute
    const Values = array.constructor as new (length: number) => TypedArray
    const values = new Values(points.length * itemSize)
    for (const [point, vertex] of points.entries()) {
      for (let component = 0; component < itemSize; component++) {
        values[point * itemSize + component] = array[vertex * itemSize + component]
      }
    }
    geometry.setAttribute(name, new BufferAttribute(values, itemSize, normalized))
  }
  if (index) {
    const moved = new Map(points.map((vertex, point) => [vertex, point]))
    geometry.setIndex(kept.map(vertex => moved.get(vertex)!))
  }
  geometry.clearGroups()
  return geometry
}

/** Fewest segments, in multiples of four, that keep a regular polygon within `tolerance` meters of its circle. */
export function circleSegments(radius: number, tolerance = 0.0005) {
  if (!(radius > 0) || !(tolerance > 0)) {
    throw new RangeError('Circle tessellation needs a positive radius and tolerance.')
  }
  const segments = Math.PI / Math.acos(1 - Math.min(1, tolerance / radius))
  return Math.max(8, Math.ceil(segments / 4) * 4)
}

/** Offsets a convex polygon of either winding inward by `distance`, outward for a negative one. */
export function insetPolygon(points: ReadonlyArray<Point>, distance: number): Array<[x: number, y: number]> {
  const area = points.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = points[(index + 1) % points.length]
    return sum + x * nextY - nextX * y
  }, 0)
  const orientation = Math.sign(area)
  return points.map((point, index) => {
    const previous = points[(index + points.length - 1) % points.length]
    const next = points[(index + 1) % points.length]
    const edgeNormal = (from: Point, to: Point) => {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1])
      return [-(to[1] - from[1]) / length * orientation, (to[0] - from[0]) / length * orientation] as Point
    }
    const a = edgeNormal(previous, point)
    const b = edgeNormal(point, next)
    const bisector: Point = [a[0] + b[0], a[1] + b[1]]
    const scale = distance / (1 + a[0] * b[0] + a[1] * b[1])
    return [point[0] + bisector[0] * scale, point[1] + bisector[1] * scale]
  })
}
