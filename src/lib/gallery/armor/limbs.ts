import type {Smith, Surface} from './Smith.ts'

import {buckle, hinge} from './fittings.ts'
import {circle, cos, form, hide, point, range, ridge, scale, sin, wear, welt} from './Smith.ts'

export type LimbWork = {
  /** Decorate a greave, thigh, vambrace or cuff between the two heights. */
  chase?: (s: Smith, at: Surface, top: number, bottom: number) => void
  /** Half widths from the ball of the foot to the tip. */
  toe: [number, number, number]
  /** The wing of a poleyn or couter protects the vulnerable joint from the side. */
  wing: (s: Smith, knee: boolean) => void
  /** Where the hand falls, forward of the waist. */
  wrist: number
}

export function leg(s: Smith, work: LimbWork) {
  const {field, roll} = s.palette
  const upper = form([969, 91, 94, 88, 98, 4], [811, 92, 94, 93, 99, 6], [753, 87, 89, 90, 101, 9], [688, 77, 80, 78, 105, 11], [621, 67, 69, 64, 109, 13], [595, 63, 63, 60, 110, 14])
  const thigh = (a: number, y: number) => upper(a, y, 8 * ridge(a, 38))
  s.shell(thigh, [969, 811, 753, 688, 633, 618, 595], (_, y) => wear(field, y > 800 || y < 630 ? -0.72 : 0))
  work.chase?.(s, thigh, 794, 648)
  hinge(s, thigh, 92, 715, 13)
  // The calf bulges to the rear and toward the inside of the leg. The ankle narrows well before the flared instep.
  const last = form([481, 61, 58, 60, 111, 17], [435, 65, 64, 76, 111, 13], [391, 67, 61, 91, 110, 9], [354, 66, 59, 96, 109, 6], [320, 62, 57, 91, 109, 3], [276, 54, 53, 78, 110, 1], [190, 43, 47, 53, 114], [147, 42, 44, 49, 115], [119, 49, 47, 54, 115], [88, 55, 66, 60, 115])
  const shin = (a: number, y: number) => {
    const p = last(a, y, (6 + y * 0.015) * ridge(a, 40) ** 1.4)
    p.y += Math.max(0, 130 - y) * (0.52 * Math.abs(cos(a - 9)) + 0.1)
    return p
  }
  s.shell(shin, [481, 448, 435, 391, 354, 320, 276, 232, 190, 147, 119, 102, 88], (a, y) => wear(field, y > 440 ? -0.85 : (a === 0 ? 0.45 : -0.18 * Number(y < 115))), 24)
  s.wire(circle(24).map(a => shin(a, 88)), 3.2, roll, true)
  s.shell((a, t) => shin(a, 88).addScaledVector(point(sin(a), 1.8, cos(a)), -t), [0, 5, 23], scale, 24)
  for (const y of [170, 375]) {
    hinge(s, shin, 91, y, 17)
  }
  s.wire([442, 400, 355, 320, 276, 190, 147, 119, 88].map(y => shin(91, y)), 1.7, scale, false, 5)
  work.chase?.(s, shin, 425, 126)
  joint(s, true, (a, y) => (y > 537 ? thigh(a, y) : shin(a, y)))
  work.wing(s, true)
  shoe(s, work.toe)
}

export function arm(s: Smith, work: LimbWork) {
  const {field, roll, lining} = s.palette
  const upper = form([1460, 72, 81, 81, 257, -11], [1380, 68, 75, 76, 268, -15], [1311, 60, 68, 67, 281, -19], [1251, 52, 56, 59, 291, -28], [1210, 50, 50, 48, 295, -35])
  s.shell(upper, [1460, 1380, 1350, 1311, 1251, 1210], (_, y) => wear(field, y > 1311 || y < 1240 ? -0.72 : 0), 18, {top: true})
  const tie = (x: number, t: number) => upper(164 + 360 * t, 1285 + x * 11 - 7 * sin(360 * t), Math.abs(x) > 1 ? -1 : 4)
  // The belt runs around the arm; from this side its upper edge is on the right.
  s.sheet(tie, [-1.12, -1, -0.89, 0.89, 1, 1.12], range(0, 1, 24), x => (Math.abs(x) === 1 ? welt : s.palette.leather))
  buckle(s, tie, 0.82, 0.035, 2.3)
  const wrist = work.wrist
  const axis = (y: number) => -18 + (1110 - y) * (wrist + 18) / 210
  const lower = form([1129, 51, 54, 51, 297], [1088, 58, 60, 55, 298], [1050, 57, 59, 56, 299], [1000, 49, 52, 47, 301], [932, 37, 42, 39, 302], [880, 33, 38, 35, 301])
  const vambrace = (a: number, y: number) => {
    const p = lower(a, y, 4 * ridge(a - 30, 34))
    p.z += axis(y)
    return p
  }
  s.shell(vambrace, [1129, 1100, 1088, 1050, 1000, 932, 880], (_, y) => wear(field, y > 1088 || y < 980 ? -0.7 : 0))
  hinge(s, vambrace, 92, 1040, 20)
  work.chase?.(s, vambrace, 1080, 995)
  joint(s, false, (a, y) => (y > 1170 ? upper(a, y) : vambrace(a, y)))
  work.wing(s, false)
  // The bell cuff is actually lined. The top ring turns down inside and meets the sleeve.
  const flare = form([981, 68, 71, 68, 301], [969, 66, 69, 65, 301], [929, 49, 55, 54, 301], [893, 40, 46, 45, 300], [879, 41, 46, 45, 300])
  const cuff = (a: number, y: number, extra = 0) => {
    const p = flare(a, y, extra)
    p.z += axis(y)
    p.y += 14 * sin(a) * (y - 879) / 102
    return p
  }
  s.wire(circle(20).map(a => cuff(a, 879)), 2.7, roll, true)
  s.shell(cuff, [981, 976, 969, 929, 902, 893, 879], (a, y) => (y > 975 ? roll : wear(field, 0.1 * sin(a))))
  s.shell((a, y) => cuff(a, y, y === 981 ? -1 : -20), [946, 975, 981], lining)
  s.wire(circle(20).map(a => cuff(a, 981)), 3.6, roll, true)
  work.chase?.(s, cuff, 969, 894)
  glove(s, wrist + 8)
}

/** An elbow or knee. Two sliding lames on either side of the cup, pivots outside, mail visible in the crook. */
function joint(s: Smith, knee: boolean, sleeve: Surface) {
  const [x, y, z] = knee ? [111, 537, 21] : [296, 1170, -43]
  const direction = knee ? 1 : -1
  const width = knee ? 72 : 60
  const depth = knee ? 91 : 78
  const {field, roll, lining} = s.palette
  const angles = range(-112, 112, 16)
  const radial = (a: number) => point(direction * sin(a), 0, direction * cos(a))
  const edgeHeight = (a: number) => (knee ? 46 : 36) + 10 * cos(a)
  const cap = (a: number, t: number) => {
    const k = 1 - (2 * t - 1) ** 2
    const r = 0.96 + 0.04 * k
    const front = depth * (0.9 + 0.1 * k) + (9 + 3 * k) * ridge(a, 48)
    return point(x + direction * sin(a) * width * r, y + edgeHeight(a) * (1 - 2 * t), z + direction * cos(a) * front)
  }
  s.sheet(cap, angles, [0, 0.1, 0.27, 0.45, 0.52, 0.67, 0.89, 1], (_, t) => wear(field, t === 0 || t === 1 ? -0.5 : 0))
  for (const sign of [-1, 1]) {
    const edge = sign < 0 ? 1 : 0
    s.wire(angles.map(a => cap(a, edge)), 3.2, roll)
    s.rivet(cap, 85 * sign, 0.5, 6)
    const reach = knee ? 116 : 86
    const end = (a: number) => sleeve(knee ? a : a + 180, y + sign * reach)
    // The overlap is a single stepped surface. Both halves finish precisely on the changing radius and axis of the sleeve beneath them.
    const steps = new Map([[0.51, 1], [0.12, 4], [0.64, 4]])
    const slide = (a: number, t: number) => {
      const p = cap(a, edge).lerp(end(a), t)
      const step = t === 0 || t === 1 ? -2 : steps.get(t) ?? 8
      return p.addScaledVector(radial(a), step - 5 * ridge(Math.abs(a) - 90, 28))
    }
    const rows = [0, 0.12, 0.44, 0.5, 0.51, 0.64, 0.94, 0.99, 1]
    for (const a of [-112, 112]) {
      s.sheet((u, t) => slide(a, t).addScaledVector(radial(a), u), [-12, 0], rows, scale)
    }
    s.sheet(slide, angles, sign > 0 ? rows.toReversed() : rows, (_, t) => {
      if (t === 0.5 || t === 0.99) {
        return roll
      }
      return wear(field, [0, 0.51, 1].includes(t) ? -1 : (t === 0.12 || t === 0.64 ? -0.24 : 0))
    })
    for (const t of [0.31, 0.78]) {
      const a = direction * 56
      s.pin(slide(a, t), radial(a), 4.5)
    }
  }
  const inset = width - 16
  const pocket = (a: number, h: number, extra = 0) => {
    const bend = knee ? -0.12 : (h > y ? 0.21 : 0.36)
    const r = inset + extra + 2.5 * cos((h - y) * 5 + sin(a) * 32)
    return point(x + r * sin(a), h, z + Math.abs(h - y) * bend + r * cos(a))
  }
  const rows = range(y + 81, y - 81, 12)
  s.mail(pocket, rows, knee ? 34 : 29)
  s.shell((a, h) => pocket(a, h, Math.abs(h - y) >= 14 ? -1 : 5), [y + 14, y + 13, y + 10, y, y - 10, y - 13, y - 14], (_, h) => (Math.abs(h - y) === 13 ? lining : s.palette.leather), 18)
}
const sole = (x: number, y: number, z: number) => point(115 + x * cos(9) + z * sin(9), y, z * cos(9) - x * sin(9))
/** Flat leather sole with a welt under six overlapping, vaulted toe plates. */
function shoe(s: Smith, toe: LimbWork['toe']) {
  const {field, roll} = s.palette
  const along = [-87, -78, -56, -18, 30, 66, 108, 151, 181, 219, 239, 247]
  const widths = [19, 40, 50, 54, 54, 55, 59, 61, toe[0], toe[1], toe[2], 7]
  const heights = [64, 87, 108, 121, 112, 90, 71, 61, 57, 48, 37, 23]
  const interp = (values: Array<number>, z: number) => {
    const i = Math.max(1, along.findIndex(k => k >= z))
    const mix = (z - along[i - 1]) / (along[i] - along[i - 1])
    return values[i - 1] + mix * (values[i] - values[i - 1])
  }
  const leather = (a: number, z: number) => sole((interp(widths, z) + 2.2) * sin(a), 15, z)
  const tread = (a: number, z: number) => {
    const edge = Math.sign(a) * 90
    const p = leather(Math.abs(a) <= 90 ? a : edge, z)
    if (Math.abs(a) >= 100) {
      p.y = 0
    }
    return p
  }
  s.sheet(tread, [-100, -90, 0, 90, 100], along, a => (Math.abs(a) === 90 ? welt : hide), {
    loop: true,
    top: true,
    bottom: true,
  })
  const instep = (a: number, z: number, raise = 0) => {
    const c = cos(a)
    const h = (interp(heights, z) - 14 + raise) * Math.max(0, c) ** 0.7
    return sole((interp(widths, z) + 0.19 * raise) * sin(a), 14 + h, z - sin(a) ** 2 * 8 * Math.max(0, Math.min(1, (z + 36) / 75, (181 - z) / 33)))
  }
  const arc = range(-90, 90, 12)
  const edges = [72, 98, 124, 151, 178, 204]
  s.sheet(instep, arc, [...along.slice(0, 6), 76], (_, z) => wear(field, z < -78 || z === 76 ? -0.6 : 0))
  const heel = (a: number, t: number) => instep(a, -87).lerp(sole(19 * sin(a), 13, -87), t)
  s.sheet(heel, arc, [1, 0], hide)
  for (const [i, start] of edges.entries()) {
    const end = edges[i + 1] ?? 247
    const over = (a: number, z: number) => instep(a, z, i === 5 ? 7 * (247 - z) / 43 : 6 * (end + 4 - z) / 30)
    s.sheet((a, h) => over(a, start).addScaledVector(point(sin(a) * cos(9), cos(a), -sin(a) * sin(9)), h), arc, [-7, 0], scale)
    s.sheet(over, arc, i === 5 ? [204, 207, 219, 239, 247] : [start, start + 3, start + 10, end + 4], (_, z) => (z <= start + 3 ? roll : wear(field, z > end ? -0.95 : 0.03)), {bottom: i === 5})
    s.wire(arc.map(a => over(a, start)), 2.3, roll, false, 5)
    s.rivet(over, 62, start + 9, 3.8)
  }
}
/** A leather palm under the metacarpal plates; individual, curled fingers with rising knuckles and three scales apiece. */
function glove(s: Smith, z: number) {
  const {field, roll, leather} = s.palette
  const gloveForm = form([895, 34, 41, 41, 300, z - 7], [858, 29, 42, 44, 301, z + 6], [816, 32, 49, 53, 299, z + 15], [788, 29, 46, 47, 294, z + 18], [772, 21, 40, 39, 290, z + 17])
  s.shell(gloveForm, [895, 858, 816, 788, 772], leather, 14, {bottom: true})
  for (let i = 0; i < 3; i++) {
    const plate = (a: number, t: number) => gloveForm(a, 892 - i * 31 - 39 * t - 7 * sin(a), 3 + t * 7)
    const arc = range(-12, 208, 12)
    s.sheet(plate, arc, [0, 0.3, 0.89, 1], (_, t) => (t === 1 ? roll : wear(field, t === 0 ? -0.72 : 0)))
    s.wire(arc.map(a => plate(a, 1)), 2.1, roll, false, 5)
    s.rivet(plate, 22, 0.6, 3.5)
  }
  for (const [i, length] of [74, 87, 84, 69].entries()) {
    const radius = i === 3 ? 8.9 : 9.9
    const digit = (a: number, t: number, extra = 0) => {
      const bend = (5 + 81 * t) * Math.PI / 180
      const r = radius * (1 - 0.15 * t - 0.44 * Math.max(0, t * 6 - 5)) + extra
      const reach = length / 1.32 + r * sin(a)
      return point(305 + reach * Math.cos(bend) - length / 1.32, 794 - reach * Math.sin(bend) + 6 * Math.cos(i * 2), z + 52 - i * 24.7 + r * cos(a) - i * t * 2)
    }
    s.sheet(digit, circle(8), [0, 0.36, 0.66, 0.86, 1], hide, {
      loop: true,
      bottom: true,
    })
    for (const [j, start] of [0, 0.37, 0.68].entries()) {
      const nail = (a: number, t: number) => digit(a, start + t * (j ? 0.32 : 0.39), 0.6 + 2 * sin(t * 130))
      s.sheet(nail, range(-14, 194, 6), [0, 0.56, 0.89, 1], (_, t) => (t === 1 ? roll : wear(field, t === 0 ? -0.75 : 0.06)))
    }
    s.pin(digit(90, 0.13, 2.2), point(1, -0.22).normalize(), 4.8)
  }
  const thumb = form([852, 14, 19, 18, 285, z + 33], [831, 18, 21, 19, 274, z + 48], [805, 17, 18, 16, 261, z + 59], [778, 14, 14, 13, 253, z + 55], [762, 9, 9, 8, 250, z + 44])
  s.shell(thumb, [852, 831, 805, 778, 762], leather, 10, {
    top: true,
    bottom: true,
  })
  for (const y of [848, 820, 792]) {
    const nail = (a: number, t: number) => thumb(a, y - 30 * t, 2 + sin(120 * t) * 3)
    s.sheet(nail, range(-99, 108, 7), [0, 0.56, 0.91, 1], (_, t) => (t === 1 ? roll : field))
    s.rivet(nail, 4, 0.54, 3.1)
  }
}
