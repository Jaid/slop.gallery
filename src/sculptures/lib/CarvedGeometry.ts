import type Carving from './Carving.ts'

import {Box3, BufferAttribute, BufferGeometry, Matrix4, Vector3} from 'three/webgpu'

import roundEdges from './roundEdges.ts'
import {samples, v} from './sections.ts'
import shareStone from './shareStone.ts'
import Solid from './Solid.ts'

export type Hull = {
  points: Float32Array
  /** fraction of the sculpture’s mass borne by this part */
  share: number
}

// evenly spread by the golden angle
const directions = samples(96, i => {
  const y = 1 - (2 * i + 1) / 96
  const radius = Math.sqrt(1 - y ** 2)
  return v(radius * Math.cos(i * 2.399963), y, radius * Math.sin(i * 2.399963))
})
/** The points that reach farthest out in any direction. A convex hull takes its shape from them alone. */
const outermost = (points: ReadonlyArray<Vector3>) => {
  const box = new Box3
  for (const point of points) {
    box.expandByPoint(point)
  }
  const size = box.getSize(new Vector3)
  const kept = new Set<Vector3>
  for (const direction of directions) {
    // Measured in the proportions of the cloud, or a long one would only keep its ends.
    const x = direction.x / size.x
    const y = direction.y / size.y
    const z = direction.z / size.z
    let farthest = points[0]
    let reach = -Infinity
    for (const point of points) {
      const distance = point.x * x + point.y * y + point.z * z
      if (!(distance > reach)) {
        continue
      }
      farthest = point
      reach = distance
    }
    kept.add(farthest)
  }
  return [...kept]
}
const flatten = (vectors: ReadonlyArray<Vector3>, change: (vector: Vector3) => Vector3) => {
  const result = new Float32Array(vectors.length * 3)
  const vector = new Vector3
  for (const [i, source] of vectors.entries()) {
    change(vector.copy(source)).toArray(result, i * 3)
  }
  return result
}

/**
 * Joins the forms of a carving without cutting them into each other, which would only add slivers along their seams. Every form stays closed.
 *
 * The faces that lie within another form are at the end of the index, past the draw range.
 */
export default class CarvedGeometry extends BufferGeometry {
  readonly hulls: Array<Hull>

  constructor({hulls, parts}: Carving, placement = new Matrix4) {
    super()
    const solids = parts.map(part => new Solid(part))
    for (const [i, solid] of solids.entries()) {
      for (const other of solids.slice(i + 1)) {
        solid.settle(other)
      }
    }
    const positions: Array<Vector3> = []
    const normals: Array<Vector3> = []
    const shown: Array<number> = []
    const covered: Array<number> = []
    for (const [i, part] of parts.entries()) {
      const {hidden} = solids[i]
      const rounded = roundEdges(part)
      for (const [corner, vertex] of rounded.corners.entries()) {
        const target = hidden[Math.floor(corner / 3)] ? covered : shown
        target.push(positions.length + vertex)
      }
      for (const [vertex, position] of rounded.positions.entries()) {
        positions.push(position)
        normals.push(rounded.normals[vertex])
      }
    }
    this.setIndex([...shown, ...covered])
    this.setDrawRange(0, shown.length)
    this.setAttribute('position', new BufferAttribute(flatten(positions, point => point.applyMatrix4(placement)), 3))
    this.setAttribute('normal', new BufferAttribute(flatten(normals, normal => normal.transformDirection(placement)), 3))
    const pieces = hulls.map(({points, volume}) => ({
      points: outermost(points),
      volume,
    }))
    const borne = shareStone(pieces)
    const total = borne.reduce((sum, volume) => sum + volume, 0)
    this.hulls = pieces.map(({points}, i) => ({
      points: flatten(points, point => point.applyMatrix4(placement)),
      share: borne[i] / total,
    }))
  }
}
