/** Split a convex polygon by a plane. Share each new corner across the cut, keeping the winding of both pieces. */
export default function splitPolygon<T>(polygon: ReadonlyArray<T>, distance: (corner: T) => number, interpolate: (a: T, b: T, t: number) => T) {
  const below: Array<T> = []
  const above: Array<T> = []
  let coplanar = true
  for (const [i, a] of polygon.entries()) {
    const b = polygon[(i + 1) % polygon.length]
    const da = distance(a)
    const db = distance(b)
    coplanar &&= da === 0
    if (da <= 0) {
      below.push(a)
    }
    if (da >= 0) {
      above.push(a)
    }
    if (da * db >= 0) {
      continue
    }
    const cut = interpolate(a, b, da / (da - db))
    below.push(cut)
    above.push(cut)
  }
  // A face on the plane belongs to one group only.
  return [below, coplanar ? [] : above] as const
}
