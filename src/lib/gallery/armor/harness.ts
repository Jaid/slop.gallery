import type {LimbWork} from './limbs.ts'
import type {Palette, Surface} from './Smith.ts'

import {suitOfArmor} from '../suitOfArmor.ts'
import {buckle, lame, strap, yoke} from './fittings.ts'
import {arm, leg} from './limbs.ts'
import {circle, cos, form, point, sin, Smith, wear, welt} from './Smith.ts'

export type Design = LimbWork & {
  chest: Surface
  cuirass: (s: Smith) => void
  fauld: (s: Smith) => void
  palette: Palette
  shoulder: (s: Smith) => void
}

const skirt = (a: number, y: number) => {
  const depth = 130 + (y - 830) * 0.076
  const r = 2 * cos(18 * a + y * 0.29) + 2 * cos(11 * a - y * 0.36)
  return point((178 + r) * sin(a), y - 25 * cos(a * 2) - 5 * sin(a * 7), (depth + r) * cos(a) - 8)
}

export function harness(design: Design, border: (degrees: number) => number) {
  const s = new Smith(design.palette)
  yoke(s, border, design.chest, suitOfArmor.collar * 1000)
  design.cuirass(s)
  design.fauld(s)
  s.mail(skirt, [1030, 932, 861, 833], 90)
  s.shell(skirt, [837, 829], wear(s.palette.lining, -0.5), 36, {bottom: true})
  for (const side of [1, -1]) {
    s.side = side
    design.shoulder(s)
    arm(s, design)
    leg(s, design)
  }
  return s.build()
}

/** A hide girdle, complete with the return through its keeper, the tongue and vacant holes. */
export function girdle(s: Smith, waist: (a: number, h: number, extra: number) => ReturnType<Surface>, y: number, offset: number, halfWidth: number) {
  const {leather, stud} = s.palette
  const belt = (a: number, u: number, depth = 7) => waist(a, y - halfWidth * u - 5 * cos(a + 52), depth)
  s.shell((a, u) => belt(a, u, Math.abs(u) > 1 ? -2 : 7), [-1.12, -1, -0.8, 0, 0.8, 1, 1.12], (_, u) => (Math.abs(u) === 1 ? welt : leather), 48)
  for (const a of [-168, -133, -96, -63, 65, 99, 132, 169]) {
    s.rivet(belt, a, 0, 5)
  }
  const end = (x: number, t: number) => belt(offset + (t - 0.45) * 60 - 5 * x * x * t ** 5, -x * 0.84, 13)
  strap(s, end, 13)
  buckle(s, end, 0.45, 0.115, 3.8, stud)
  s.rivet(end, 0, 0.87, 4.6)
  const keeper = (x: number, t: number) => belt(offset + 17 + 2.4 * x, t * 2.2 - 1.1, 16 - 8 * Math.abs(2 * t - 1) ** 6)
  strap(s, keeper, 4, stud)
}

/** The floating gusset and three progressively smaller, flaring spaulder lames under a shoulder cap. */
export function sleeve(s: Smith) {
  const seat = form([1555, 78, 89, 91, 230, -6], [1456, 78, 95, 98, 251, -10], [1375, 62, 69, 69, 266, -14])
  s.mail(seat, [1555, 1500, 1456, 1410, 1375], 56)
  const fitting = form([1510, 91, 104, 115, 242, -11], [1430, 94, 105, 113, 256, -8], [1360, 77, 87, 91, 272, -12], [1320, 66, 74, 76, 281, -16])
  for (let i = 0; i < 3; i++) {
    const at = (a: number, t: number) => fitting(a, 1473 - 42 * i - 59 * t - 15 * sin(a), t * 10 - 1)
    lame(s, at, 20)
    for (const a of [20, 148]) {
      s.rivet(at, a, 0.64, 4.6)
    }
  }
}

/** Leather along the underside of a rolled edge. */
export function linedEdge(s: Smith, at: Surface, count: number) {
  const inner = (a: number, t: number) => at(a, 1).addScaledVector(point(sin(a), 0.7, cos(a)), -t)
  s.shell(inner, [17, 7, 0], (_, t) => (t === 17 ? wear(s.palette.lining, -0.9) : s.palette.lining), count)
  s.wire(circle(count).map(a => at(a, 1)), 4.5, s.palette.roll, true)
}

/** Two straps come over each shoulder, fastened on the breast and on the back. */
export function suspend(s: Smith, shell: (a: number, y: number, extra: number) => ReturnType<Surface>, span: number) {
  for (const side of [-1, 1]) {
    for (const back of [false, true]) {
      const a = side * (back ? 180 - span : span)
      const tie = (x: number, t: number) => shell(a + 5.3 * x + side * (back ? 1 : -1) * (4 * t + 1.4 * x * x * t ** 4), 1581 - 103 * t + 13 * x ** 2 * t ** 3, 4.5 - 9 * Math.max(0, 1 - 10 * t))
      strap(s, tie, 9)
      s.rivet(tie, 0, 0.86, 5.7)
      if (back) {
        s.rivet(tie, 0, 0.55)
      } else {
        buckle(s, tie, 0.49, 0.114, 3, s.palette.stud)
      }
    }
  }
}

/** Suspend a tasset from a hoop on two leather straps. */
export function hang(s: Smith, plate: Surface, xs: Array<number>, length: number, halfWidth = 0.083) {
  for (const center of xs) {
    const tie = (x: number, t: number) => plate(center + halfWidth * x, (t - 0.26) * length)
    strap(s, tie, 10)
    buckle(s, tie, 0.56, 0.115, 2.5, s.palette.stud)
    s.rivet(tie, 0, 0.86)
    s.rivet(tie, 0, 0.12, 4.3)
  }
}

