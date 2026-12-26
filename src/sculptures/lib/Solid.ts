import type {CarvedPart} from './Carving.ts'

import {MeshBVH} from 'three-mesh-bvh'
import {BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Ray, Vector3} from 'three/webgpu'

import facesCross from './facesCross.ts'
import Groups from './Groups.ts'

const unmoved = new Matrix4
// No carving is lined up with this direction, so a ray along it doesn’t graze edges.
const wayOut = new Vector3(0.5377, 0.6193, 0.5721)

/** A closed form that finds out which of its faces lie within others, so no one ever sees them. */
export default class Solid {
  /** by face, 1 if the stone of another form covers it */
  readonly hidden: Uint8Array
  private readonly bvh: MeshBVH
  private readonly corners: ReadonlyArray<number>
  private readonly geometry = new BufferGeometry
  private readonly points: Float32Array

  constructor({indices, points}: Pick<CarvedPart, 'indices' | 'points'>) {
    this.corners = indices
    this.hidden = new Uint8Array(indices.length / 3)
    this.points = new Float32Array(points.length * 3)
    for (const [i, point] of points.entries()) {
      point.toArray(this.points, i * 3)
    }
    this.geometry.setIndex(indices)
    this.geometry.setAttribute('position', new BufferAttribute(this.points, 3))
    this.geometry.computeBoundingBox()
    this.bvh = new MeshBVH(this.geometry, {
      indirect: true,
      targetLeafSize: 2,
    })
  }

  /** where its surface is in a direction, as seen from within */
  reach(origin: Vector3, direction: Vector3) {
    return this.bvh.raycastFirst(new Ray(origin, direction), DoubleSide)?.point
  }

  /** hides what of these two forms lies in the other */
  settle(other: Solid) {
    if (!this.geometry.boundingBox!.intersectsBox(other.geometry.boundingBox!)) {
      return
    }
    const cut = new Uint8Array(this.hidden.length)
    const otherCut = new Uint8Array(other.hidden.length)
    this.bvh.bvhcast(other.bvh, unmoved, {intersectsRanges: (start, count, otherStart, otherCount) => {
      for (let i = start; i < start + count; i++) {
        const face = this.bvh.resolveTriangleIndex(i)
        for (let j = otherStart; j < otherStart + otherCount; j++) {
          const otherFace = other.bvh.resolveTriangleIndex(j)
          if (!(!(cut[face] && otherCut[otherFace]) && facesCross(this.points, this.corners, face, other.points, other.corners, otherFace))) {
            continue
          }
          cut[face] = 1
          otherCut[otherFace] = 1
        }
      }
      return false
    }})
    this.hideIn(other, cut)
    other.hideIn(this, otherCut)
  }

  /** Between the faces that are `cut` by the other form’s surface, whole patches of this one lie either in it or out of it, so one point tells for each. */
  private hideIn(other: Solid, cut: Uint8Array) {
    if (!cut.includes(1)) {
      if (other.holds(0, this)) {
        this.hidden.fill(1)
      }
      return
    }
    const whole = this.near(other).filter(face => !cut[face])
    const patches = new Groups(this.points.length / 3)
    for (const face of whole) {
      patches.join(this.corners[face * 3], this.corners[face * 3 + 1])
      patches.join(this.corners[face * 3], this.corners[face * 3 + 2])
    }
    const covered = new Map<number, boolean>
    for (const face of whole) {
      if (this.hidden[face]) {
        continue
      }
      const patch = patches.of(this.corners[face * 3])
      if (covered.getOrInsertComputed(patch, () => other.holds(patch, this))) {
        this.hidden[face] = 1
      }
    }
  }

  /** Whether the stone of this form surrounds that point of another one: the way out leaves it more often than it enters it. That also holds for a form that folds over into itself. */
  private holds(point: number, of: Solid) {
    const origin = new Vector3
    origin.fromArray(of.points, point * 3)
    if (!this.geometry.boundingBox!.containsPoint(origin)) {
      return false
    }
    let exits = 0
    let last = -1
    for (const {distance, face} of this.bvh.raycast(new Ray(origin, wayOut), DoubleSide).toSorted((a, b) => a.distance - b.distance)) {
      // Where the way out meets an edge, both of its faces report it.
      if (!face || distance === last) {
        continue
      }
      exits += Math.sign(face.normal.dot(wayOut))
      last = distance
    }
    return exits > 0
  }

  /** The faces around another form. None of the others can lie in it. */
  private near(other: Solid) {
    const box = other.geometry.boundingBox!
    const faces: Array<number> = []
    this.bvh.shapecast({
      intersectsBounds: bounds => bounds.intersectsBox(box),
      intersectsRange: (start, count) => {
        for (let i = start; i < start + count; i++) {
          faces.push(this.bvh.resolveTriangleIndex(i))
        }
        return false
      },
    })
    return faces
  }
}
