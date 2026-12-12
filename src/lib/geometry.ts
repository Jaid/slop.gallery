import type {BufferGeometry, TypedArray} from 'three/webgpu'

import {BufferAttribute, Vector3} from 'three/webgpu'

export {mergeParts} from 'knot-materials/mergeParts.ts'

/** a point in a plane */
type Point = readonly [x: number, y: number]
/** a point of a curve in space, at a place along it */
type Curve = (at: number) => readonly [x: number, y: number, z: number]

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

/** how many chords stand in for a curve along a stretch between two breaks while {@link samplesWithin} searches it, at least and at most */
const leastChords = 128
const mostChords = 2 ** 15
/** how many of those chords a piece spans at least, so that they follow the curve far closer than the piece does: with fewer, the stretch is searched again in four times as many */
const chordsPerPiece = 8
/** how often it halves the span it searches for the end of a piece, which gets it within a thousandth of a chord */
const searchHalvings = 10
/** how often it halves its search for the least allowance under which its pieces come out as few, and so about as even */
const evenHalvings = 4
/**
 * Where to cut curves into straight pieces that all stay within `tolerance` of them, as few as that takes: the places along them in order, from `from` to `to`, 0 and 1 unless told, both among them with every one of the `breaks`, like where the curves kink.
 * All of the curves share the places, like the rows of a lattice share its columns. Between two breaks, the pieces come out about as even as that few allow instead of leaving a short one at the end, so a curve as bent all along is cut into pieces as long.
 */
export function samplesWithin(curves: ReadonlyArray<Curve>, tolerance: number, {breaks = [], from = 0, to = 1}: {
  breaks?: ReadonlyArray<number>
  from?: number
  to?: number
} = {}) {
  if (!curves.length || !(tolerance > 0) || from === to || breaks.some(place => !(place > Math.min(from, to) && place < Math.max(from, to)))) {
    throw new RangeError('Sampling needs a curve, a positive tolerance, two ends apart and its breaks between them.')
  }
  const stops = [...new Set([from, ...breaks, to])].toSorted((a, b) => (a - b) * Math.sign(to - from))
  return [from, ...stops.slice(1).flatMap((stop, stretch) => cutStretch(curves, tolerance, stops[stretch], stop))]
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
/**
 * Where to cut the stretch of the curves between two places into straight pieces within `tolerance` of them, see {@link samplesWithin}: the places after `from`, up to `to`.
 * Many short chords stand in for every curve, `chordCount` of them, three coordinates a corner: a place between two corners lies on the chord between them.
 */
function cutStretch(curves: ReadonlyArray<Curve>, tolerance: number, from: number, to: number, chordCount = leastChords): Array<number> {
  const chords = curves.map(curve => {
    const corners = new Float64Array((chordCount + 1) * 3)
    for (let corner = 0; corner <= chordCount; corner++) {
      corners.set(curve(from + (to - from) * corner / chordCount), corner * 3)
    }
    return corners
  })
  const start = [0, 0, 0]
  const end = [0, 0, 0]
  /** how far the curves stand off the straight piece between two places along the stretch at most, in chords from its start: at every corner between them, each against where the piece lies as far along */
  const deviation = (first: number, last: number) => {
    let most = 0
    for (const corners of chords) {
      for (let axis = 0; axis < 3; axis++) {
        start[axis] = chordPoint(corners, first, axis)
        end[axis] = chordPoint(corners, last, axis)
      }
      for (let corner = Math.floor(first) + 1; corner < last; corner++) {
        const share = (corner - first) / (last - first)
        let square = 0
        for (let axis = 0; axis < 3; axis++) {
          square += (corners[corner * 3 + axis] - start[axis] - (end[axis] - start[axis]) * share) ** 2
        }
        most = Math.max(most, square)
      }
    }
    return Math.sqrt(most)
  }
  /** where the pieces end, each as far on as it stays within the allowance */
  const march = (allowance: number) => {
    const ends: Array<number> = []
    let stride = 1
    for (let last = 0; last < chordCount;) {
      // As far as the piece before went, then twice as far with every try, until the piece stands off too far or reaches the end.
      let near = last
      let far = Math.min(last + stride, chordCount)
      let within = deviation(last, far) <= allowance
      while (within && far < chordCount) {
        near = far
        far = Math.min(last + (far - last) * 2, chordCount)
        within = deviation(last, far) <= allowance
      }
      if (!within) {
        for (let halving = 0; halving < searchHalvings; halving++) {
          const middle = (near + far) / 2
          if (deviation(last, middle) > allowance) {
            far = middle
          } else {
            near = middle
          }
        }
        // It moves on at least a little, whatever the curves do.
        far = Math.max(near, last + 2 ** -searchHalvings)
      }
      stride = far - last
      last = far
      ends.push(far)
    }
    return ends
  }
  // The chords themselves stand off their curves, by the square of how much shorter they are than a piece.
  const allowed = tolerance * (1 - chordsPerPiece ** -2)
  let ends = march(allowed)
  const pieces = ends.length
  if (pieces * chordsPerPiece > chordCount && chordCount < mostChords) {
    return cutStretch(curves, tolerance, from, to, chordCount * 4)
  }
  if (pieces > 1) {
    // The last piece only takes what the others left. Were the curves as bent all along, pieces shorter by the share it falls short of the one before would all be as long, and stand off less by the square of that.
    const short = (ends[pieces - 1] - ends[pieces - 2]) / (ends[pieces - 2] - (ends[pieces - 3] ?? 0))
    let [tight, loose] = [allowed * Math.min(1, (pieces - 1 + short) / pieces) ** 2, allowed]
    const even = march(tight)
    // Bent otherwise, or a hair too tight, they need a little more than that for as few pieces: the least that does.
    for (let halving = 0; halving < evenHalvings && even.length > pieces; halving++) {
      const middle = (tight + loose) / 2
      const tried = march(middle)
      if (tried.length > pieces) {
        tight = middle
      } else {
        loose = middle
        ends = tried
      }
    }
    if (even.length === pieces) {
      ends = even
    }
  }
  return ends.map(place => (place === chordCount ? to : from + (to - from) * place / chordCount))
}
/** A coordinate of a curve at a place along the chords standing in for it, in chords from their start. */
function chordPoint(corners: Float64Array, place: number, axis: number) {
  const corner = Math.min(Math.floor(place), corners.length / 3 - 2)
  const first = corners[corner * 3 + axis]
  return first + (corners[corner * 3 + 3 + axis] - first) * (place - corner)
}
