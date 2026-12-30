import type {Curve, Smith, Surface} from './Smith.ts'

import {brass, circle, cos, point, proud, range, scale, sin, voidBlack, wear, welt} from './Smith.ts'

/** An articulated hoop. Its lower edge stands proud then folds under, leaving a dark step onto the next lame. */
export function lame(s: Smith, at: Surface, count: number, field = s.palette.field, binding = s.palette.roll) {
  const lip = (a: number, t: number) => {
    const p = at(a, Math.min(1, t))
    const reach = t > 1 ? -5.5 : (t >= 0.94 ? 2 : 0)
    return p.addScaledVector(point(sin(a), 0, cos(a)), reach)
  }
  s.shell(lip, [0, 0.33, 0.84, 0.94, 1, 1.01], (a, t) => {
    if (t >= 0.94) {
      return t > 1 ? scale : binding
    }
    return wear(field, t === 0 ? -1 : (t < 0.4 ? -0.22 : 0.09 * cos(a)))
  }, count)
}

/** Saddle leather with burnished, rounded edges. `at` is the strap face, across −1…1, from its anchor at 0 to its tip at 1. */
export function strap(s: Smith, at: Surface, rows = 6, color = s.palette.leather) {
  const sides: Surface = (x, t) => proud(at, x * 0.96, t, Math.abs(x) > 1 ? -7 : (t === 0 || t === 1 ? -5 : 0))
  s.sheet(sides, [-1.1, -1, -0.84, 0, 0.84, 1, 1.1], [0, ...range(0.026, 0.974, rows), 1], (x, t) => (Math.abs(x) > 1 || t === 0 || t === 1 ? voidBlack : (Math.abs(x) === 1 ? welt : color)))
}

/** Rounded frame, roller, prong and two eyelets on either side. */
export function buckle(s: Smith, at: Surface, center = 0.5, half = 0.14, size = 2.5, metal = brass) {
  const place = (x: number, y: number) => proud(at, x, center + half * y, size * 0.65)
  const frame = [[-1.08, -0.72], [-1, -0.94], [-0.74, -1], [0, -1], [0.74, -1], [1, -0.94], [1.08, -0.72], [1.08, 0.72], [1, 0.94], [0.74, 1], [0, 1], [-0.74, 1], [-1, 0.94], [-1.08, 0.72]]
  s.wire(frame.map(([x, y]) => place(x, y)), size, metal, true)
  s.wire([place(-0.74, -1), place(0, -1), place(0.74, -1)], size * 1.38, metal)
  s.wire([place(0, -1), proud(at, 0, center, size * 1.9), place(0, 1.15)], size * 0.69, metal)
  for (const step of [-1.8, 1.8]) {
    s.rivet(at, 0, center + half * step, size * 0.94, voidBlack)
  }
}

/** The pinned hinge of a greave or a vambrace, straddling its opening along the outside seam. */
export function hinge(s: Smith, plate: Surface, angle: number, y: number, width: number) {
  const leaf = (x: number, v: number) => proud(plate, angle + width * x, y - v, -2)
  s.sheet(leaf, [-1, -0.86, 0, 0.86, 1], [-8, -6.5, 6.5, 8], (u, t) => (Math.abs(t) === 8 || Math.abs(u) === 1 ? scale : s.palette.highlight))
  for (const x of [-0.66, 0.66]) {
    s.rivet(leaf, x, 0, 3.2)
  }
  for (const v of [-10, -3, 4]) {
    s.wire([leaf(0, v), leaf(0, v + 6.6)], 3.5, v === -3 ? scale : s.palette.stud)
  }
}

/** A dished rondel or a flower-shaped wing with its own rolled edge. `profile` measures the radius around it. */
export function shield(s: Smith, center: ReturnType<Curve>, axis: ReturnType<Curve>, profile: (a: number) => number, depth: number, field = s.palette.field, n = 32) {
  const normal = axis.clone().normalize()
  const right = point(0, 1).cross(normal).normalize()
  const up = normal.clone().cross(right)
  const disk = (a: number, t: number) => {
    const r = profile(a) * t
    const bulge = depth * (1 - t ** 1.6) + (t >= 0.95 ? 2.5 : 0)
    return center.clone().addScaledVector(right, sin(a) * r).addScaledVector(up, -cos(a) * r).addScaledVector(normal, bulge)
  }
  s.shell(disk, [0.05, 0.32, 0.76, 0.89, 0.95, 1], (_, t) => (t > 0.92 ? s.palette.roll : wear(field, t === 0.89 ? -0.6 : 0)), n)
  s.shell((a, t) => disk(a, 1).addScaledVector(normal, -t), [0, 5], scale, n)
  s.shell((a, t) => disk(a, t).addScaledVector(normal, -5 - (depth + 21) * (1 - t ** 1.6)), [1, 0.56, 0.12], scale, n)
  s.pin(disk(0, 0), normal, 9)
  return disk
}

/** A raised fillet tapering at the ends. `across` lies in the surface, transverse to `path`. */
export function rib(s: Smith, path: Curve, across: Curve, out: Curve, width: (t: number) => number, rise: number, paint = s.palette.highlight, count = 10) {
  const blade = (x: number, t: number) => path(t).addScaledVector(across(t), width(t) * x).addScaledVector(out(t), Math.abs(x) === 1 || t === 0 || t === 1 ? -2.5 : (1 - Math.abs(x)) * rise + 1)
  s.sheet(blade, [-1, -0.74, 0, 0.74, 1], range(0, 1, count), x => (Math.abs(x) === 1 ? scale : (x === 0 ? wear(paint, 0.45) : paint)))
}

/** The collar under the pickup is common to all the armorers. Its last ring follows the helmet’s actual footprint with 1.5 mm to settle into. */
export function yoke(s: Smith, border: (degrees: number) => number, body: Surface, height: number) {
  const rings = [[64, -75], [67, 1], [66, 14], [69, 21], [74, 28], [80, 28], [85, 23], [89, 14]]
  const shares = [0.64, 0.82, 0.92, 1]
  const last = rings.length + shares.length
  const seat = (a: number, row: number) => {
    if (row === last) {
      return body(a, 1580)
    }
    const t = shares[row - rings.length]
    const [r, dy] = rings[row] ?? [t * border(a) * 1000, -1.5 + 21.5 * (1 - t * t)]
    return point(sin(a) * r, height + dy, cos(a) * r)
  }
  for (const a of circle(12)) {
    s.pin(seat(a, 8), point(sin(a) * 0.15, 1, cos(a) * 0.15).normalize(), 4.5)
  }
  s.wire(circle(48).map(a => seat(a, 7)), 2.4, s.palette.roll, true)
  s.wire(circle(48).map(a => body(a, 1580)), 3.6, s.palette.roll, true)
  s.sheet(seat, circle(48), range(0, last, last), (_, row) => {
    if (row < 2) {
      return voidBlack
    }
    if (row < 7) {
      return row === 2 ? s.palette.lining : s.palette.roll
    }
    return wear(s.palette.field, row < last ? -0.48 : -0.25)
  }, {
    loop: true,
    top: true,
  })
}
