import type {Face, Outline, Point, Surface} from './profile.ts'

import {timbers} from 'wood-materials'

import {withWoodGrain} from '#src/lib/gallery/woodGrain.ts'

import Cabinet from './Cabinet.ts'
import {both, level, profile, rectangle, ring, tau, turn} from './profile.ts'

const height = 922
const bow = (x: number) => 0.000123 * x * x
const face: Face = (x, y, z) => [x, y, z - bow(x)]
/** The outline of the top. All the moldings, even the string let into it, follow the bow of the drawers. */
const plan: Outline = d => {
  const w = 1030 - d
  const nose = (x: number) => bow(x) - 787 + d
  const path: Array<Point> = []
  for (let i = -10; i <= 10; i++) {
    const x = (w - 19) * i / 10
    path.push([x, nose(x)])
  }
  // The front corners are rounded, as a flat cut would throw the whole lamp back at once.
  const corner = [1, 2, 3, 4, 5].map((step): Point => {
    const angle = step / 5 * Math.PI / 2
    return [w - 19 * (1 - Math.sin(angle)), nose(w) + 22 * (1 - Math.cos(angle))]
  })
  path.push(...corner, [w, 126 - d], [w - 8, 134 - d], [8 - w, 134 - d], [-w, 126 - d], ...corner.toReversed().map(([x, y]): Point => [-x, y]))
  return path
}
/** A bow-front chest of drawers, two short ones over two long ones, in crossbanded flame mahogany on shaped bracket feet. */
export default function chestOfDrawers() {
  const shop = new Cabinet
  const {brass} = shop
  const mahogany = shop.wood({
    timber: {
      ...timbers.sapele,
      color: timbers.sapele.color.with({
        dark: 0x47_16_0B,
        light: 0x92_48_28,
        ring: 0x34_0E_09,
      }),
      meander: 11,
    },
    scale: 0.44,
    roughness: 0.36,
    gloss: 0.3,
    glossRoughness: 0.26,
  })
  const satin = shop.wood({
    timber: {
      ...timbers.sapele,
      title: 'Crotch mahogany',
      color: timbers.sapele.color.with({
        dark: 0x65_25_0E,
        light: 0xD3_78_39,
        ring: 0x70_27_13,
      }),
      meander: 13,
      rings: 105,
    },
    scale: 0.44,
    roughness: 0.38,
    gloss: 0.25,
    glossRoughness: 0.25,
  }, 'attribute')
  const maple = shop.stain('Maple string', 0xDA_9D_55, 0xFF_E1_8D)
  const black = shop.wood({
    timber: timbers.ebony,
    roughness: 0.48,
    scale: 0.36,
  })
  black.order = 1
  // Undercut ogee edge, crossband, light and dark strings.
  profile(plan, level, [
    [mahogany, 46, 856],
    [mahogany, 35, 873],
    [mahogany, 28, 879],
    [black, 16, 879],
    [mahogany, 16, 886],
    [mahogany, 5, 892],
    [mahogany, 0, 900],
    [mahogany, 0, height],
  ], true)
  profile(plan, level, [[black, 23, height], [mahogany, 28, height], [black, 77, height], [maple, 81, height], [black, 89, height], [satin, 96, height]])
  satin.field(plan(96), height, level)
  mahogany.field(plan(46), 856, level, [], true)
  // Straight back and a dark recess behind the drawers.
  const body: Outline = d => plan(87 + d).map(([x, y]) => [x * 1.035, y > 0 ? y - 63 : y + 34])
  profile(body, level, [[black, 0, 170], [black, 0, 856]])
  shop.slab(body, 0, 170, 856)
  for (const [cy, h] of [[292, 226], [524, 208], [746, 194]]) {
    if (cy === 746) {
      for (const side of both) {
        drawer(shop, mahogany, satin, maple, black, side * 446, cy, 880, h)
      }
    } else {
      drawer(shop, mahogany, satin, maple, black, 0, cy, 1772, h)
    }
  }
  const fronts = plan(79).slice(0, 21)
  shop.hull(fronts.flatMap(([x]) => [face(x, 170, 710), face(x, 856, 710)]))
  const foot: Outline = d => plan(8 + d).map(([x, y]) => [x, y > 0 ? y - 131 : y])
  profile(foot, level, [[mahogany, 10, 110], [mahogany, 0, 118], [mahogany, 0, 135], [black, 10, 145], [mahogany, 10, 151], [mahogany, 34, 163], [mahogany, 37, 170]], true)
  mahogany.field(foot(10), 110, level, [], true)
  mahogany.field(foot(37), 170, level)
  shop.slab(foot, 9, 110, 170)
  for (const side of both) {
    // Raised end panels and reeded stiles with gilt neck rings.
    const end: Face = (x, y, z) => [side * z, y, 269 - side * x]
    mahogany.panel(rectangle(0, 513, 518, 686), 964, 984, 6, end)
    mahogany.panel(rectangle(0, 513, 439, 596), 984, 997, 9, end)
    satin.field(rectangle(0, 513, 364, 520)(0), 997.7, end)
    const post = side * 934
    mahogany.panel(rectangle(post, 513, 87, 686), 503, 575, 7)
    for (const x of [-23, 0, 23]) {
      turn((u, v, h) => [post + x + u, h, 574 - v], 10, [[mahogany, 10, 216], [mahogany, 10, 809]])
    }
    for (const y of [213, 812]) {
      brass.panel(rectangle(post, y, 82, 13), 574, 588, 3)
    }
    shop.box(side * 944, 513, 299, 100, 686, 578)
    // Bracket ends run up into the underside of the plinth. The narrow toe turns back out at the floor.
    for (const z of [38, 524]) {
      const shape: Outline = d => rectangle((910 - Math.max(0, -d) / 2) * side, -z - 46, 128 - d, 90 - d / 4)(0)
      profile(shape, level, [[mahogany, 18, 0], [mahogany, 16, 12], [mahogany, 31, 29], [mahogany, 26, 51], [mahogany, -20, 77], [mahogany, -69, 96], [mahogany, -158, 109], [mahogany, -158, 110]])
      shop.hull([0, 110].flatMap(y => shape(y ? -158 : 18).map(([x, v]) => level(x, v, y))))
    }
  }
  const chest = shop.assemble(plan, height, 66, mahogany, [1920, -100, 644])
  // Consecutive leaves laid open like a book. The crotch flares outward from the joint.
  const veneer = chest.meshes.find(({material}) => material === satin.material)!
  withWoodGrain(veneer.geometry, (x, y, z) => {
    if (y > 0.91) {
      return [x, z]
    }
    const u = Math.abs(x)
    return u > 0.99 ? [y, z] : [u + 0.5 * y, y - 0.27 * u]
  }, 0.327)
  return chest
}
/** A drawer’s molding and bookmatched veneer, divided along the bow so even a grazing view sees a curved front. */
function drawer(shop: Cabinet, mahogany: Surface, satin: Surface, maple: Surface, black: Surface, cx: number, y: number, width: number, h: number) {
  const {brass} = shop
  const steps = cx ? 8 : 16
  const path: Outline = d => {
    const edge = (s: number) => Array.from({length: steps + 1}, (_, i): Point => [cx + s * (0.5 - i / steps) * (width - 2 * d), y + s * (h / 2 - d)])
    return [...edge(-1), ...edge(1)]
  }
  profile(path, face, [
    [mahogany, 0, 664],
    [mahogany, 0, 707],
    [mahogany, 4, 713],
    [mahogany, 10, 713],
    [black, 15, 708],
    [mahogany, 18, 708],
    [maple, 21, 708],
    [black, 30, 708],
    [satin, 34, 708],
  ])
  const field = path(34).map(([x, yy]) => face(x, yy, 708))
  satin.strip(field.slice(0, steps + 1), field.slice(steps + 1).toReversed())
  for (const center of cx ? [cx] : [-442, 442]) {
    // Oval stamped roses, turned button and heavy free drop ring, swelling at the grip.
    const rose: Face = (x, yy, z) => face(center + x, y + yy + 11, 708 + z)
    const ovalPlate: Face = (x, yy, z) => rose(x * 1.38, yy, z)
    turn(ovalPlate, 24, [[brass, 41, -1], [brass, 41, 4], [black, 37, 7], [brass, 32, 6], [brass, 26, 10], [brass, 12, 14]])
    turn(rose, 14, [[brass, 12, 13], [brass, 10, 27], [brass, 17, 33], [black, 17, 40], [brass, 12, 45], [brass, 6, 47]])
    const grip = (a: number) => ring(24, t => {
      const r = (8 - 3 * Math.sin(t)) * Math.cos(a)
      return [(73 + r) * Math.cos(t), (36 + r) * Math.sin(t) - 23]
    }).map(([x, yy]) => rose(x, yy, 29 - yy * 0.23 + (8 - (yy + 23) / 12) * Math.sin(a)))
    let previous = grip(0)
    for (let i = 1; i <= 8; i++) {
      const next = grip(i * tau / 8)
      brass.band(previous, next, true)
      previous = next
    }
    shop.box(center, y - 10, 734 - bow(center), 156, 100, 54)
  }
}
