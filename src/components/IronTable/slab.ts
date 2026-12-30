import type {IronTable} from '#src/lib/gallery/ironTable.ts'
import type {IronTableHole} from '#src/lib/gallery/IronTableGeometry.ts'

import {BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2} from 'three/webgpu'

import {alchemySink} from '#src/lib/gallery/alchemy/alchemyMachine.ts'
import {flange, lift} from '#src/lib/gallery/alchemy/SinkGeometry.ts'

/** A section through the nosing, top to bottom. Both distances are in meters, measured from the sharp corner of the original slab. */
export type Section = ReadonlyArray<readonly [inset: number, drop: number]>

/** Carry a molding around all four corners, keeping the top and bottom planes exactly flat. The cross-section, not the length of the adjacent faces, determines the smoothing normals. */
export function slab(table: IronTable, holes: ReadonlyArray<IronTableHole>, radius: number, section: Section) {
  const {depth, height, length, top} = table
  const positions: Array<number> = []
  const normals: Array<number> = []
  const indices: Array<number> = []
  const corners = 7
  function rim(inset: number) {
    return Array.from({length: 4 * (corners + 1)}, (_, i) => {
      const quarter = Math.floor(i / (corners + 1))
      const angle = (quarter + i % (corners + 1) / corners) * Math.PI / 2
      const dx = Math.cos(angle)
      const dz = Math.sin(angle)
      return {
        x: (quarter === 0 || quarter === 3 ? 1 : -1) * (length / 2 - radius) + dx * (radius - inset),
        z: (quarter < 2 ? 1 : -1) * (depth / 2 - radius) + dz * (radius - inset),
        dx,
        dz,
      }
    })
  }
  // Counterbore a seat for the lip of the fixed sink. Allow for the chord error as one part rotates past the other.
  const bores = holes.map(({center: [x, z], radius: bore}) => {
    const sides = 96
    const ring = (r: number) => Array.from({length: sides}, (_, i) => {
      const angle = i * Math.PI * 2 / sides
      const dx = Math.cos(angle)
      const dz = Math.sin(angle)
      const reach = r / Math.cos(Math.PI / sides) + 0.00025
      return {
        x: x + dx * reach,
        z: z + dz * reach,
        dx,
        dz,
      }
    })
    return {
      mouth: ring(bore + flange - alchemySink.thickness),
      throat: ring(bore),
    }
  })
  function join(count: number, inward = false) {
    const base = positions.length / 3 - count
    for (let i = 0; i < count; i++) {
      const a = base + i
      const b = base + (i + 1) % count
      if (inward) {
        indices.push(a, b, a - count, a - count, b, b - count)
      } else {
        indices.push(a, a - count, b, a - count, b - count, b)
      }
    }
  }
  for (const [i, [inset, drop]] of section.entries()) {
    const [beforeX, beforeY] = section[i - 1] ?? [inset + 1, drop]
    const [afterX, afterY] = section[i + 1] ?? [inset + 1, drop]
    const normal = new Vector2(drop - beforeY, beforeX - inset)
    const below = new Vector2(afterY - drop, inset - afterX)
    normal.normalize().add(below.normalize()).normalize()
    const ring = rim(inset)
    for (const {x, z, dx, dz} of ring) {
      positions.push(x, height - drop, z)
      normals.push(dx * normal.x, normal.y, dz * normal.x)
    }
    if (i) {
      join(ring.length)
    }
  }
  for (const {mouth, throat} of bores) {
    const seat = height + lift - alchemySink.thickness - 0.00025
    const row = (ring: typeof mouth, y: number, flat = false) => {
      for (const {x, z, dx, dz} of ring) {
        positions.push(x, y, z)
        if (flat) {
          normals.push(0, 1, 0)
        } else {
          normals.push(-dx, 0, -dz)
        }
      }
    }
    row(mouth, height)
    row(mouth, seat)
    join(mouth.length, true)
    row(mouth, seat, true)
    row(throat, seat, true)
    join(mouth.length, true)
    row(throat, seat)
    row(throat, height - top)
    join(throat.length, true)
  }
  for (const upper of [true, false]) {
    const base = positions.length / 3
    const outline = rim((upper ? section[0] : section.at(-1)!)[0])
    const point = ({x, z}: {
      x: number
      z: number
    }) => {
      positions.push(x, upper ? height : height - top, z)
      normals.push(0, upper ? 1 : -1, 0)
      return new Vector2(x, z)
    }
    const triangles = ShapeUtils.triangulateShape(outline.map(point), bores.map(({mouth, throat}) => (upper ? mouth : throat).map(point)))
    for (const [a, b, c] of triangles) {
      indices.push(base + a, base + (upper ? c : b), base + (upper ? b : c))
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setIndex(indices)
  return geometry
}
