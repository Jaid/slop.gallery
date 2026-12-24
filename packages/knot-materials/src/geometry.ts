import type {BufferGeometry} from 'three/webgpu'

import {TorusKnotGeometry, Vector3} from 'three/webgpu'

/** How finely the knot’s tube is cut: the number of cells on it, which come out about square, or how many there are along the knot and around the tube. A cell is two triangles. */
export type KnotSegments = {
  along: number
  around: number
} | number

/** the cells of a knot whose material doesn’t ask for others: 256 along it and 32 around it, 16 384 triangles */
export const defaultKnotSegments = 8192
/** The tube is 7.18 m long and 0.82 m around, so about eight times as many cells along it as around it are square. */
const tubeProportion = 8

/** Spreads a number of cells over both axes in proportion to the tube, meeting it as closely as whole cells can. */
export function splitKnotSegments(segments: KnotSegments) {
  let split = segments
  if (typeof split === 'number') {
    const around = Math.max(3, Math.round(Math.sqrt(split / tubeProportion)))
    split = {
      along: Math.round(split / around),
      around,
    }
  }
  const {along, around} = split
  if (!Number.isSafeInteger(along) || !Number.isSafeInteger(around) || along < 3 || around < 3) {
    throw new RangeError(`A knot needs at least 3 whole segments along it and around it, not ${along} × ${around}.`)
  }
  return {
    along,
    around,
  }
}

const defaultSplit = splitKnotSegments(defaultKnotSegments)
// Preserve the knot’s radius, tube thickness and winding; only tessellation changes.
export const knotGeometryArgs = [0.45, 0.13, defaultSplit.along, defaultSplit.around, 2, 3] satisfies ConstructorParameters<typeof TorusKnotGeometry>

/** Smooth tangents are required by anisotropic finishes; derivative fallback facets each triangle. */
export function createKnotGeometry(segments: KnotSegments = defaultKnotSegments) {
  const {along, around} = splitKnotSegments(segments)
  const [radius, tube,,, p, q] = knotGeometryArgs
  const geometry = new TorusKnotGeometry(radius, tube, along, around, p, q)
  geometry.computeTangents()
  const tangent = geometry.getAttribute('tangent')
  const sum = new Vector3
  const other = new Vector3
  const join = (a: number, b: number) => {
    sum.fromBufferAttribute(tangent, a).add(other.fromBufferAttribute(tangent, b)).normalize()
    const handedness = tangent.getW(a)
    tangent.setXYZW(a, sum.x, sum.y, sum.z, handedness)
    tangent.setXYZW(b, sum.x, sum.y, sum.z, handedness)
  }
  // UV duplicates must remain separate, but their shading frames must meet seamlessly.
  for (let v = 0; v <= around; v++) {
    join(v, along * (around + 1) + v)
  }
  for (let u = 0; u <= along; u++) {
    join(u * (around + 1), u * (around + 1) + around)
  }
  geometry.computeBoundingBox()
  return geometry
}

/** The knot’s mesh as finely cut as each material asks for, made once for all that ask for the same. */
export class KnotGeometries {
  private readonly geometries = new Map<string, BufferGeometry>

  dispose() {
    for (const geometry of this.geometries.values()) {
      geometry.dispose()
    }
    this.geometries.clear()
  }

  get(segments: KnotSegments = defaultKnotSegments) {
    const {along, around} = splitKnotSegments(segments)
    const key = `${along}×${around}`
    let geometry = this.geometries.get(key)
    if (!geometry) {
      geometry = createKnotGeometry(segments)
      this.geometries.set(key, geometry)
    }
    return geometry
  }
}
