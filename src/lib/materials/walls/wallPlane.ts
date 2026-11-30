import {normalWorldGeometry, positionWorld, select, vec2} from 'three/tsl'

/** World meters along and up a wall, or XZ on a soffit. One pattern spans separate wall meshes without depending on their UVs. */
export function wallPlane() {
  const n = normalWorldGeometry
  const along = positionWorld.x.mul(n.z).sub(positionWorld.z.mul(n.x))
  const p = select(n.y.abs().lessThan(0.5), vec2(along, positionWorld.y), positionWorld.xz).toVar()
  const width = p.fwidth()
  return {
    p,
    footprint: width.x.max(width.y),
  }
}
