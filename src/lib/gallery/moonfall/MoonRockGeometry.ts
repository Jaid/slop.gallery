import type {Vec3} from '../types.ts'
import type RockForm from './RockForm.ts'
import type {BufferGeometry} from 'three/webgpu'

import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {Float32BufferAttribute, IcosahedronGeometry, Vector3} from 'three/webgpu'

/** where a rock lies in the stone all moon rocks are of, see `MoonRockMaterial` */
export type RockGrain = {
  /** where its origin lies in the stone’s pattern, in meters, so no two rocks show the same pattern */
  offset: Vec3
  /** how pale its stone is, from 0 for the darkest to 1 for the palest */
  paleness: number
}

/** the points of a ball of radius 1 and the triangles between them, by detail, which every rock of that detail is pushed out of: welding its points takes longer than everything else about a rock */
const balls = new Map<number, BufferGeometry>
/**
 * A moon rock of the `form`, in its own frame, lying on the ground at y = 0: the points of a ball pushed out to where the form’s surface lies, so its triangles are about as large all over.
 * Every point carries `rockGrain`: where it lies in the stone, which `MoonRockMaterial` paints it by, and how pale the stone is.
 *
 * It has 20 × (10 × `detail`)² triangles: 2000 at the base detail.
 */
export default function moonRockGeometry(form: RockForm, {offset: [offsetX, offsetY, offsetZ], paleness}: RockGrain, detail = 1) {
  const geometry = ball(detail).clone()
  const position = geometry.getAttribute('position')
  const grain = new Float32Array(position.count * 4)
  const point = new Vector3
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).normalize()
    form.point(point.x, point.y, point.z, point)
    position.setXYZ(i, point.x, point.y, point.z)
    grain.set([point.x + offsetX, point.y + offsetY, point.z + offsetZ, paleness], i * 4)
  }
  geometry.setAttribute('rockGrain', new Float32BufferAttribute(grain, 4))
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
    sphere.deleteAttribute('normal')
    sphere.deleteAttribute('uv')
    welded = mergeVertices(sphere)
    sphere.dispose()
    balls.set(detail, welded)
  }
  return welded
}
