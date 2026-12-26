import {ConvexHull} from 'three/addons/math/ConvexHull.js'
import {Box3, BufferAttribute, BufferGeometry, Matrix4, Vector3} from 'three/webgpu'

import Carving from './Carving.ts'
import roundEdges from './roundEdges.ts'
import {samples, v} from './sections.ts'
import shareStone from './shareStone.ts'
import Solid from './Solid.ts'

export type Hull = {
  points: Float32Array
  /** fraction of the sculpture’s mass borne by this part */
  share: number
}

/** how much a collider may lack of its shape, in meters */
const slack = 0.002
// evenly spread by the golden angle
const directions = samples(16, i => {
  const y = 1 - (2 * i + 1) / 16
  const radius = Math.sqrt(1 - y ** 2)
  return v(radius * Math.cos(i * 2.399963), y, radius * Math.sin(i * 2.399963))
})
/** The points a convex piece takes its shape from: the ones that reach farthest out in a few directions, then those that still stand out most from the faces between them. */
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
  for (let count = 0; count < kept.size;) {
    count = kept.size
    const hull = new ConvexHull
    hull.setFromPoints([...kept])
    if (hull.faces.length === 0) {
      return [...points] // Those few don’t span anything yet.
    }
    for (const {constant, normal} of hull.faces) {
      let farthest: Vector3 | undefined
      let reach = constant + slack
      for (const point of points) {
        const distance = normal.dot(point)
        if (!(distance > reach)) {
          continue
        }
        farthest = point
        reach = distance
      }
      if (farthest) {
        kept.add(farthest)
      }
    }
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

/** Carves a work form by form. Nothing is carved before it is constructed, so a class that extends another one can change every step. */
export default abstract class CarvedMesh {
  /** Returns only the finished geometry, so nothing that was needed on the way there stays in memory. */
  static build(this: new () => CarvedMesh) {
    // eslint-disable-next-line unicorn/no-unreadable-new-expression -- `this` is the class to build.
    const mesh = new this
    mesh.apply()
    return mesh.join()
  }

  /** takes every form of the work */
  readonly carving = new Carving(this.getDetail())

  /** Carves all forms. */
  abstract apply(): void

  /** how many times as finely as in realtime the work is carved, in either direction */
  getDetail() {
    return 1
  }

  /** how the finished work is turned, scaled and moved on the socket */
  getPlacement() {
    return new Matrix4
  }

  /**
   * Joins the forms without cutting them into each other, which would only add slivers along their seams. Every form stays closed.
   *
   * The faces that lie within another form are at the end of the index, past the draw range.
   */
  join() {
    const {hulls, parts} = this.carving
    const placement = this.getPlacement()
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
    const geometry = new BufferGeometry
    geometry.setIndex([...shown, ...covered])
    geometry.setDrawRange(0, shown.length)
    geometry.setAttribute('position', new BufferAttribute(flatten(positions, point => point.applyMatrix4(placement)), 3))
    geometry.setAttribute('normal', new BufferAttribute(flatten(normals, normal => normal.transformDirection(placement)), 3))
    const pieces = hulls.map(({points, volume}) => ({
      points: outermost(points),
      volume,
    }))
    const borne = shareStone(pieces)
    const total = borne.reduce((sum, volume) => sum + volume, 0)
    return Object.assign(geometry, {
      hulls: pieces.map(({points}, i): Hull => ({
        points: flatten(points, point => point.applyMatrix4(placement)),
        share: borne[i] / total,
      })),
    })
  }
}
