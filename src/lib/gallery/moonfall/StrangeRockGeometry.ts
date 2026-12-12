import type RockForm from './RockForm.ts'
import type {BufferGeometry} from 'three/webgpu'

import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {IcosahedronGeometry, Vector3} from 'three/webgpu'

/** the points of a ball of radius 1 and the triangles between them, by detail, which every rock of that detail is pushed out of: welding its points takes longer than everything else about a rock */
const balls = new Map<number, BufferGeometry>
/**
 * A strange rock of the `form`, in its own frame, lying on the ground at y = 0: the points of a ball pushed out to where the form’s surface lies, so its triangles are about as large all over.
 * Its stone, the Salon’s, reads nothing but where its points lie. It still carries the ball’s `uv`, so its attributes are those of the Salon’s socket, whose pipelines it then shares.
 *
 * It has 20 × (10 × `detail`)² triangles: 2000 at the base detail.
 */
export default function strangeRockGeometry(form: RockForm, detail = 1) {
  const geometry = ball(detail).clone()
  const position = geometry.getAttribute('position')
  const point = new Vector3
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).normalize()
    form.point(point.x, point.y, point.z, point)
    position.setXYZ(i, point.x, point.y, point.z)
  }
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

/** The ball of the detail, 20 × (10 × `detail`)² triangles about as large all over. Never drawn itself, so it holds nothing to release. */
function ball(detail: number) {
  let welded = balls.get(detail)
  if (!welded) {
    const sphere = new IcosahedronGeometry(1, 10 * detail - 1)
    welded = mergeVertices(sphere)
    sphere.dispose()
    balls.set(detail, welded)
  }
  return welded
}
