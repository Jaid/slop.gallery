import type {FacetVertex} from '../lib/FacetedOrnament.ts'

import FacetedOrnament from '../lib/FacetedOrnament.ts'

export type Layer = {
  from: number
  to: number
  z: number
}

/** Two cut edges, each with a pentagon on the face, one on the side and two cuts between them. */
export const trianglesPerRepeat = 2 * (3 + 3 + 2)
/** Two uncut ends, on both edges, a quad on both the face and the side. */
export const endTriangles = 2 * 2 * 2 * 2

/** A mitered strip with two hand-cut edges. Each chip takes a wedge out of the arris instead of painting a shadow onto it. */
export function chippedStrip(halfLength: number, layer: Layer, floor: number, count: number, tier: number) {
  const mesh = new FacetedOrnament
  const {from, to, z} = layer
  const center = (from + to) / 2
  const land = Math.min(0.012, (halfLength + from) * 0.2)
  // Position fractional stations between the two miters even where the width of the strip changes.
  const at = (t: number, r: number, depth = z, cavity = 0): FacetVertex => [(2 * t - 1) * (halfLength + r), r, depth, (2 * t - 1) * (halfLength + r), r + (depth - z) * 0.55, cavity]
  const inset = land / (2 * (halfLength + center))
  const station = (step: number) => {
    const wander = step > 0 && step < count ? 0.18 * Math.sin(step * 2.78 + tier * 0.63) : 0
    return inset + (step + wander) / count * (1 - 2 * inset)
  }
  for (const [edge, direction] of [[from, 1], [to, -1]] as const) {
    // Reverse the winding on the outer edge, which faces the other way.
    const face = (a: FacetVertex, b: FacetVertex, c: FacetVertex) => (direction === 1 ? mesh.triangle(a, b, c) : mesh.triangle(a, c, b))
    const end = (t0: number, t1: number) => {
      const a = at(t0, edge)
      const b = at(t1, edge)
      const f0 = at(t0, edge, floor)
      const f1 = at(t1, edge, floor)
      const c0 = at(t0, center)
      const c1 = at(t1, center)
      face(a, b, c1)
      face(a, c1, c0)
      face(f0, f1, b)
      face(f0, b, a)
    }
    end(0, inset)
    for (let i = 0; i < count; i++) {
      const t0 = station(i)
      const t1 = station(i + 1)
      // Alternating lean and irregular depth are the knife strokes; the miters stay straight.
      const bias = (i + tier + (direction === 1 ? 0 : 1)) % 2 === 0 ? 0.39 : 0.61
      const variation = Math.sin(i * 2.71 + tier * 4.12 + direction)
      const tip = t0 + (t1 - t0) * (bias + 0.05 * variation)
      const a = at(t0, edge, z, -0.3)
      const b = at(t1, edge, z, -0.3)
      const cut = at(tip, edge + direction * (0.0075 + 0.0015 * variation), z, 0.7)
      const notch = at(tip, edge, z - (z - floor) * (0.71 - 0.11 * variation), 0.6)
      const c0 = at(t0, center)
      const c1 = at(t1, center)
      const f0 = at(t0, edge, floor)
      const f1 = at(t1, edge, floor)
      face(a, cut, c0)
      face(cut, c1, c0)
      face(cut, b, c1)
      face(f0, f1, notch)
      face(f0, notch, a)
      face(notch, f1, b)
      face(a, notch, cut)
      face(cut, notch, b)
    }
    end(1 - inset, 1)
  }
  return mesh.geometry({kind: tier + 1})
}
