import type {Design} from './harness.ts'
import type {Smith} from './Smith.ts'

import {buckle, lame, shield, strap} from './fittings.ts'
import {girdle, hang, linedEdge, sleeve, suspend} from './harness.ts'
import {brass, circle, cos, finish, form, hide, point, range, ridge, scale, sin, swell, wear} from './Smith.ts'

const steel = finish(0xA6_A9_AC, 0.322)
const silver = finish(0xD5_D2_CA, 0.28, 0.96, 0.32)
const globe = form([1580, 187, 200, 185], [1552, 198, 196, 183], [1500, 206, 204, 179], [1444, 207, 212, 171], [1402, 202, 214, 162], [1360, 193, 207, 155], [1320, 182, 191, 147], [1266, 166, 162, 133], [1210, 147, 143, 125], [1171, 140, 136, 121], [1146, 148, 141, 128])
const chest = (a: number, y: number, extra = 0) => globe(a, y, extra + 7 * ridge(a, 26) * swell((y - 1380) / 123))
const raised = (a: number, y: number, extra = 0) => chest(a, y, extra + 10 + 5 * ridge(a, 40))
const crest = (a: number) => 1235 + 144 * ridge(a, 70) ** 2 + 53 * ridge(180 - Math.abs(a), 70)
/** A two-piece breast, drawn into a narrow waist, with its lower plate buckled high on the upper. */
function cuirass(s: Smith) {
  const {roll} = s.palette
  s.shell(chest, [1580, 1568, 1552, 1528, 1500, 1474, 1444, 1402, 1360, 1320, 1266, 1210, 1171], (a, y) => wear(steel, Math.abs(sin(a)) > 0.75 ? -0.51 : (y > 1567 ? -0.27 : 0)), 48)
  const plackart = (a: number, t: number) => raised(a, crest(a) * (1 - t) + 1146 * t, 3 * ridge(t - 0.48, 0.5))
  s.shell(plackart, [0, 0.046, 0.19, 0.4, 0.58, 0.74, 0.91, 1], (a, t) => wear(steel, t === 0 || t === 1 ? -0.54 : 0.21 * ridge(a, 27)), 48)
  const angles = circle(48)
  s.sheet((a, t) => plackart(a, 0).addScaledVector(point(sin(a), 0.16, cos(a)), -t), angles, [17, 0], scale, {loop: true})
  for (const t of [0, 1]) {
    s.wire(angles.map(a => plackart(a, t)), 4.5, roll, true)
  }
  s.wire(angles.map(a => plackart(a, 0.08)), 1.95, silver, true, 5)
  for (const a of [-164, -58, -35, -13, 13, 35, 58, 164]) {
    s.rivet(plackart, a, 0.2)
  }
  const catchPlate = (x: number, t: number) => chest(3.85 * x, 1442 - 112 * t - x ** 2 * 4, 6 + 17 * Math.min(1, Math.max(0, 8 * (t - 0.44))))
  strap(s, catchPlate, 12)
  buckle(s, catchPlate, 0.69, 0.098, 2.7)
  for (const t of [0.14, 0.89]) {
    s.rivet(catchPlate, 0, t, 4.7)
  }
  suspend(s, chest, 37)
  // Rolled edges of the armholes turning under the mail gussets.
  for (const side of [-1, 1]) {
    for (const back of [false, true]) {
      const rim = (t: number, x: number) => {
        const a = 48 + 28 * t - 8 * sin(165 * t) + x
        return chest((back ? 180 - a : a) * side, 1581 - t * 356, 0.6)
      }
      s.wire(range(0, 1, 13).map(t => rim(t, 0)), 4.5, roll)
      s.wire(range(0, 1, 13).map(t => rim(t, -3)), 1.45, scale)
      for (const t of [0.19, 0.46, 0.73, 0.88]) {
        const p = rim(t, -6)
        s.pin(p, point(side, 0, back ? -1 : 1).normalize(), 4.4)
      }
    }
  }
  girdle(s, raised, 1175, -12, 19)
}
const shieldAt = (x: number, t: number, extra = 0) => {
  const a = 3 + x * 64 + 9 * t - 5 * t * x
  const y = 984 - 171 * t + 61 * (x - 0.42) ** 2 * t + 13 * x * x
  const reach = 160 - 25 * t + 13 * sin(t * 149) + 7 * ridge(x - 0.435, 0.37)
  return point((201 + 20 * t + extra) * sin(a), y, (reach + extra) * cos(a) + 5 * x + 33 * t * x)
}
/** Fauld of four hoops and a pair of solid, shield-shaped tassets. */
function fauld(s: Smith) {
  const hoop = form([1155, 147, 143, 129], [1100, 164, 151, 139], [1046, 188, 165, 153], [988, 210, 175, 167])
  for (let i = 0; i < 4; i++) {
    const at = (a: number, t: number) => hoop(a, 1160 - i * 41 - 53 * t - 12 * cos(a) ** 2, t * 8)
    lame(s, at, 32)
    for (const a of [-140, -61, -22, 22, 61, 140]) {
      s.rivet(at, a, 0.62, 4.4)
    }
  }
  for (const side of [-1, 1]) {
    s.side = side
    const xs = range(0, 1, 14)
    s.sheet(shieldAt, xs, [0, 0.09, 0.32, 0.66, 0.95, 1], (_, t) => wear(steel, t < 0.12 ? -0.72 : (t > 0.93 ? -0.15 : 0)))
    const rim = [...xs.slice(0, -1).map(x => shieldAt(x, 0)), ...range(0, 1, 7).slice(0, -1).map(t => shieldAt(1, t)), ...xs.slice(1).toReversed().map(x => shieldAt(x, 1)), ...range(1, 0, 7).slice(0, -1).map(t => shieldAt(0, t))]
    s.wire(rim, 3.8, silver, true)
    for (const x of [0.09, 0.43, 0.91]) {
      s.rivet(shieldAt, x, 0.91, 4.8)
    }
    hang(s, (x, t) => shieldAt(x, t, 5.5 + (23 - 9 * x) * swell((t - 0.025) / 0.223)), [0.225, 0.72], 0.58)
  }
  s.side = 1
}
/** Larger on the bridle side. The cutaway on the other leaves room to couch a lance. */
function shoulder(s: Smith) {
  sleeve(s)
  const left = s.side > 0
  const cap = (a: number, t: number) => {
    const k = sin(100 * t)
    const forward = cos(a)
    const wing = (left ? 1 : 0.56) * swell((a + 38) / 43)
    const x = 244 + 17 * t + 112 * k * sin(a) - 48 * k * wing
    const y = 1606 - (171 + 43 * sin(a) + (left ? 60 : 21) * wing) * (1 - cos(90 * t)) + 7 * wing * k
    const z = -7 + (forward > 0 ? 139 : 164) * k * forward + 80 * wing * k ** 1.7
    return point(x, y, z)
  }
  s.shell(cap, [0.018, 0.15, 0.27, 0.4, 0.56, 0.72, 0.87, 0.94, 1], (a, t) => wear(steel, t === 1 || sin(a) < -0.93 ? -0.52 : 0), 32, {top: true})
  linedEdge(s, cap, 32)
  s.wire(circle(32).map(a => cap(a, 0.92)), 1.9, silver, true)
  for (const a of [-157.5, -33.75, -11.25, 11.25, 45, 90, 135, 168.75]) {
    s.rivet(cap, a, 0.83, 5.2)
  }
  // A second plate sliding over the crown, turned under the rising collar.
  const cop = (a: number, t: number) => cap(a, t * (0.48 + 0.06 * cos(a))).addScaledVector(point(sin(a) * t, 1, cos(a) * t), 6)
  s.shell(cop, [0.012, 0.35, 0.67, 1], steel, 24, {top: true})
  s.wire(circle(24).map(a => cop(a, 1)), 3, silver, true)
  s.shell((a, t) => cop(a, 1).addScaledVector(point(sin(a), 1, cos(a)), -t), [0, 12], scale, 24)
  for (const a of [0, 90, 165]) {
    s.rivet(cop, a, 0.8, 5.5)
  }
}

export const milan: Design = {
  palette: {
    field: steel,
    highlight: finish(0xBE_C0_BD, 0.32),
    roll: silver,
    stud: brass,
    lining: finish(0x67_21_10, 0.74, 0),
    leather: hide,
  },
  chest,
  cuirass,
  fauld,
  shoulder,
  wrist: 52,
  toe: [52, 33, 17],
  wing(s, knee) {
    const center = knee ? point(185, 537, 27) : point(360, 1170, -29)
    const normal = point(1, 0.03, knee ? 0.075 : 0.13)
    const disk = shield(s, center, normal, a => (knee ? 60 : 52) + 12 * cos(2 * a) + 17 * cos(3 * a + 84), knee ? 18 : 13)
    for (const a of [-90, 90]) {
      s.rivet(disk, a, 0.71, 4.8)
    }
  },
}
