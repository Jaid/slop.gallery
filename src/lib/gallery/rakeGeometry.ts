import type {BufferGeometry} from 'three/webgpu'

import {clamp} from 'math'
import {Matrix4, Vector3} from 'three/webgpu'

import {sliceGeometry} from './CurvedBoxGeometry.ts'

const tolerance = 1e-5
/**
 * Shears a part of a level wall along with its slope, in place, rather than rotating it: its ends stay plumb, and so does its section.
 * What runs on past `half` the wall’s width either way, round an outside corner, turns level there, like the next wall’s. There, no two of its triangles share a vertex.
 */
export default function rakeGeometry(geometry: BufferGeometry, slope: number, half: number) {
  const shear = new Matrix4
  shear.set(1, 0, 0, 0, slope, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)
  geometry.computeBoundingBox()
  const {min, max} = geometry.boundingBox!
  if (Math.max(-min.x, max.x) < half + tolerance) {
    return geometry.applyMatrix4(shear)
  }
  // Cut where it bends, with corners of their own for the faces on both sides of each bend.
  sliceGeometry(geometry, 0, [-half, half])
  const flat = geometry.toNonIndexed()
  for (const name of Object.keys(flat.attributes)) {
    geometry.setAttribute(name, flat.getAttribute(name))
  }
  flat.dispose()
  const position = geometry.getAttribute('position')
  geometry.setIndex(Array.from({length: position.count}, (_, vertex) => vertex))
  const normal = geometry.getAttribute('normal')
  const direction = new Vector3
  for (let corner = 0; corner < position.count; corner += 3) {
    const middle = (position.getX(corner) + position.getX(corner + 1) + position.getX(corner + 2)) / 3
    const raking = Math.abs(middle) < half
    for (let vertex = corner; vertex < corner + 3; vertex++) {
      position.setY(vertex, position.getY(vertex) + slope * clamp(position.getX(vertex), -half, half))
      if (!raking) {
        continue
      }
      direction.fromBufferAttribute(normal, vertex)
      direction.x -= slope * direction.y
      direction.normalize()
      normal.setXYZ(vertex, direction.x, direction.y, direction.z)
    }
  }
  return geometry
}
