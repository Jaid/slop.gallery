import type {Wall, WallOpening} from '../placement/wallGeometry.ts'
import type {Material} from 'three/webgpu'

import {BufferAttribute, BufferGeometry, Vector3} from 'three/webgpu'

import {openingBottom, openingTop} from '../placement/wallGeometry.ts'
import {openingCasingFronts, openingPlinth, wallFace} from './architectureDimensions.ts'
import splitPolygon from './splitPolygon.ts'

/** The inside of one opening, from the wall’s center line to the front of the casing. Never the room-facing surround. */
export type OpeningLining<T = Material> = {
  /** Leave the casing as it is, or give the last `share` of the depth its own finish. Without an edge the lining runs all the way through. */
  edge?: {
    material: T
    share: number
  } | 'casing'
  material: T
}
/** A lining can reuse the actual casing, including a world’s default trim, without having to duplicate its material. */
export type LiningFor<T = Material> = (wall: Wall, hole: WallOpening, trim: T) => OpeningLining<T> | undefined

type Part = 'surface' | 'trim'
type Cut = {
  a: number
  b: number
  t: number
}

// A CSG vertex on a seam, like the top of a plinth at 0.4 m, can lie a fraction of a micrometer off it in Float32. Splitting there again would leave zero-area slivers.
const distance = (value: number, plane: number) => (Math.abs(value - plane) < 1e-6 ? 0 : value - plane)

/** The two halves of an opening between back-to-back walls of the same trim style. Measure the second finish’s share across the whole opening, including at the wider plinths. */
export function pairedLinings<T>(first: T, second: T, secondShare: number): readonly [OpeningLining<T>, OpeningLining<T>] {
  checkShare(secondShare)
  const half = (material: T, edge: T, share: number): OpeningLining<T> => {
    if (share >= 1) {
      return {material: edge}
    }
    if (share === 0 || material === edge) {
      return {material}
    }
    return {
      material,
      edge: {
        material: edge,
        share,
      },
    }
  }
  return [half(second, first, 2 * (1 - secondShare)), half(first, second, 2 * secondShare)]
}

/** Group the visible triangles of a wall or its trim by finish. Only split triangles inside the chosen openings that actually straddle a seam. The cached solid, including the hidden back used for collision, stays intact. */
export default function withOpeningReveals<T>(source: BufferGeometry, wall: Wall, part: Part, finishes: Record<Part, T>, lining: LiningFor<T>) {
  const face = finishes[part]
  const unchanged = {
    geometry: source,
    material: face,
  }
  const openings = wall.holes?.map(hole => partLining(wall, hole, part, face, lining(wall, hole, finishes.trim))).filter(opening => opening !== undefined)
  if (!openings?.length) {
    return unchanged
  }
  const position = source.getAttribute('position')
  // Unbend each corner, not the centroid: a facet’s chord lies inside the curve.
  const points = Array.from({length: position.count}, (_, i) => {
    const point = new Vector3
    return unbend(point.fromBufferAttribute(position, i), wall)
  })
  const cuts: Array<Cut> = []
  const interpolate = (a: number, b: number, t: number) => {
    cuts.push({
      a,
      b,
      t,
    })
    const cut = new Vector3
    return points.push(cut.lerpVectors(points[a], points[b], t)) - 1
  }
  const groups = new Map<T, Array<number>>([[face, []]])
  const emit = (material: T, polygon: ReadonlyArray<number>) => {
    if (polygon.length < 3) {
      return
    }
    const group = groups.getOrInsertComputed(material, () => [])
    for (let i = 1; i < polygon.length - 1; i++) {
      group.push(polygon[0], polygon[i], polygon[i + 1])
    }
  }
  const normal = new Vector3
  const side = new Vector3
  const {start, count} = source.drawRange
  const end = Math.min(start + count, source.index?.count ?? position.count)
  for (let i = start; i < end; i += 3) {
    const corners = [i, i + 1, i + 2].map(index => source.index?.getX(index) ?? index)
    const [a, b, c] = corners.map(index => points[index])
    normal.subVectors(c, b).cross(side.subVectors(a, b)).normalize()
    const u = (a.x + b.x + c.x) / 3
    const y = (a.y + b.y + c.y) / 3
    // The outside of a casing faces across the wall too. Test the actual arch, not just its bounding rectangle.
    const opening = Math.abs(normal.z) < 0.5 && openings.find(({hole}) => y <= openingTop(hole, u, 1e-3) && y >= openingBottom(hole, u) - 1e-3)
    if (!opening) {
      emit(face, corners)
      continue
    }
    const {inside, outside, casing, plinth} = opening
    if (inside === outside) {
      emit(inside, corners)
      continue
    }
    const line = (polygon: ReadonlyArray<number>, depth: number) => {
      // A triangle that ends on the plinth can leave just its edge on the other side.
      if (polygon.length < 3) {
        return
      }
      const [inner, outer] = splitPolygon(polygon, index => distance(points[index].z, depth), interpolate)
      emit(inside, inner)
      emit(outside, outer)
    }
    if (plinth === casing) {
      line(corners, casing)
    } else {
      const [foot, jamb] = splitPolygon(corners, index => distance(points[index].y, openingPlinth.height), interpolate)
      line(foot, plinth)
      line(jamb, casing)
    }
  }
  if (groups.size === 1) {
    return unchanged
  }
  const geometry = cutGeometry(source, cuts)
  const indices: Array<number> = []
  const materials: Array<T> = []
  for (const [material, group] of groups) {
    if (!group.length) {
      continue
    }
    geometry.addGroup(indices.length, group.length, materials.length)
    materials.push(material)
    for (const vertex of group) {
      indices.push(vertex)
    }
  }
  geometry.setIndex(indices)
  return {
    geometry,
    material: materials,
  }
}

function checkShare(share: number) {
  if (!(share >= 0 && share <= 1)) {
    throw new RangeError('The share of a lining must be between zero and one.')
  }
}
/** The two finishes visible within this part and the depths at which they meet, if the part needs a change at all. */
function partLining<T>(wall: Wall, hole: WallOpening, part: Part, face: T, finish?: OpeningLining<T>) {
  const bare = wall.trimStyle === 'none' || hole.casing === false
  if (!finish || part === 'trim' && (bare || finish.edge === 'casing')) {
    return
  }
  const edge = finish.edge === 'casing' ? undefined : finish.edge
  const share = edge?.share ?? 0
  checkShare(share)
  const inner = share === 1 && edge ? edge.material : finish.material
  const outer = share > 0 && edge ? edge.material : inner
  const plain = wall.trimStyle === 'plain'
  const front = bare ? wallFace : openingCasingFronts[plain ? 'plain' : 'classic']
  const foot = bare || plain || hole.bottom ? front : openingPlinth.front
  const reach = 1 - share
  // A cut on the far side of the wall face leaves this entire part in one finish.
  const inside = part === 'trim' && foot * reach <= wallFace ? outer : inner
  const outside = part === 'surface' && front * reach >= wallFace ? inner : outer
  if (inside === face && outside === face) {
    return
  }
  return {
    hole,
    inside,
    outside,
    casing: front * reach,
    plinth: foot * reach,
  }
}
/** Measure an existing vertex in the wall’s frame before it was bent or sheared. Only the measurements are straightened, never the rendered facets. */
function unbend(point: Vector3, wall: Wall) {
  const {x, y, z} = point
  const radius = wall.curveRadius
  if (radius) {
    point.x = Math.atan2(x / radius, 1 - z / radius) * radius
    point.z = radius - Math.sign(radius) * Math.hypot(x, radius - z)
  } else if (wall.slope) {
    point.y = y - wall.slope * x
  }
  return point
}
/** Append just the new corners, interpolating the actual positions, normals and UVs along the original edges, including around a bend. */
function cutGeometry(source: BufferGeometry, cuts: ReadonlyArray<Cut>) {
  const result = new BufferGeometry
  for (const [name, attribute] of Object.entries(source.attributes)) {
    const size = attribute.itemSize
    const values = new Float32Array((attribute.count + cuts.length) * size)
    values.set(attribute.array)
    let next = attribute.count * size
    for (const {a, b, t} of cuts) {
      for (let component = 0; component < size; component++) {
        const from = values[a * size + component]
        values[next++] = from + (values[b * size + component] - from) * t
      }
    }
    const copied = new BufferAttribute(values, size)
    if (name === 'normal') {
      const normal = new Vector3
      for (let i = attribute.count; i < copied.count; i++) {
        normal.fromBufferAttribute(copied, i).normalize()
        copied.setXYZ(i, normal.x, normal.y, normal.z)
      }
    }
    result.setAttribute(name, copied)
  }
  return result
}
