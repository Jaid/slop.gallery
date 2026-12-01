import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

/** The web, its arch moldings and the edge of its glass all sample the same ellipse. In particular a stripe a centimeter wide cannot disappear into the coarser chord of another mesh. */
export const archSegments = 40

/** Sweep a profile round a half-ellipse and, with `jamb`, down its two uprights. Each strip has smooth normals along the bend and a crease against the next strip. Profiles can continue one another in different metals without overlapping a single face. */
export default function archMolding(width: number, height: number, section: ReadonlyArray<readonly [inset: number, front: number]>, jamb = 0) {
  const positions: Array<number> = []
  const normals: Array<number> = []
  const uvs: Array<number> = []
  const indices: Array<number> = []
  for (let k = 1; k < section.length; k++) {
    const [a, b] = [section[k - 1], section[k]]
    const inset = b[0] - a[0]
    const front = b[1] - a[1]
    for (let i = jamb ? -1 : 0; i <= archSegments + (jamb ? 1 : 0); i++) {
      const angle = Math.max(0, Math.min(archSegments, i)) / archSegments * Math.PI
      const cos = Math.cos(angle)
      const sin = Math.sin(angle)
      const foot = i < 0 || i > archSegments ? jamb : 0
      const base = positions.length / 3
      for (const [cut, depth] of [a, b]) {
        const w = width - cut
        const h = height - cut
        positions.push(w * cos, h * sin - foot, depth)
        // d(position)/d(angle) × d(position)/d(profile), pointing away from the molding.
        const nx = h * cos * front
        const ny = w * sin * front
        const nz = inset * (w * sin ** 2 + h * cos ** 2)
        const length = Math.hypot(nx, ny, nz)
        normals.push(nx / length, ny / length, nz / length)
        uvs.push(angle, depth)
      }
      if (i > (jamb ? -1 : 0)) {
        indices.push(base - 2, base, base - 1, base - 1, base, base + 1)
      }
    }
  }
  const mesh = new BufferGeometry
  mesh.setAttribute('position', new Float32BufferAttribute(positions, 3))
  mesh.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  mesh.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  mesh.setIndex(indices)
  return mesh
}
