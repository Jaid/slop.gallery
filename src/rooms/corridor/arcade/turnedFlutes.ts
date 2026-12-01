import {LatheGeometry, Vector2, Vector3} from 'three/webgpu'

/** A turned profile with flutes fading into its plain collars; the last point around each ring shares the first point’s shading normal across the lathe’s UV seam. */
export default function turnedFlutes(profile: ReadonlyArray<readonly [radius: number, y: number, cut?: number]>, flutes: number, segments: number) {
  const geometry = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments)
  const p = geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const cut = profile[i % profile.length][2] ?? 0
    const scale = 1 - cut * (1 - Math.cos(flutes * Math.atan2(p.getX(i), p.getZ(i))))
    p.setXYZ(i, p.getX(i) * scale, p.getY(i), p.getZ(i) * scale)
  }
  geometry.computeVertexNormals()
  const n = geometry.getAttribute('normal')
  const average = new Vector3
  const last = new Vector3
  for (let i = 0; i < profile.length; i++) {
    const end = p.count - profile.length + i
    average.fromBufferAttribute(n, i).add(last.fromBufferAttribute(n, end)).normalize()
    n.setXYZ(i, average.x, average.y, average.z)
    n.setXYZ(end, average.x, average.y, average.z)
  }
  return geometry
}
