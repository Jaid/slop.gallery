import type {Stone} from '../lib/materials/FrameStoneMaterial.ts'
import type {PlanePoint, RestingSurface} from '../lib/ornaments.ts'

import hsl from 'okhsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {mx_noise_float, vec3} from 'three/tsl'

import {visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {along, assembleFrame, corners, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {footprintOf} from '../lib/materials/carving.ts'
import FrameStoneMaterial from '../lib/materials/FrameStoneMaterial.ts'
import {block, relief, sheet, triangles} from '../lib/ornaments.ts'

const imageDepth = -0.06
/** the sunk field the chevrons run along, and the band of billets outside it */
const field = {
  from: 0.016,
  to: 0.08,
  z: -0.058,
}
const billetBand = {
  from: 0.082,
  to: 0.094,
  z: -0.048,
}
/** a roll at the sight edge, the field sunk behind it, a step up to the band of billets, and a hollow chamfer falling to the wall */
const profile = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, -0.05)
  .arc(0.014, -0.05, 0.5, {steps: 10})
  .line(field.from, field.z)
  .line(field.to, field.z)
  .line(billetBand.from, billetBand.z)
  .line(billetBand.to, billetBand.z)
  .arc(0.118, -0.07, -0.22, {steps: 8})
  .line(0.118, frameBack)
  .line(-0.004, frameBack)
/** the two rolls bent into chevrons along the field, each between how far in and out past the opening it zigzags, as thick as `radius` */
const rolls = [{
  inner: 0.022,
  outer: 0.054,
}, {
  inner: 0.039,
  outer: 0.071,
}] as const
const rollRadius = 0.0052
/** half a chevron’s pitch along the member, at the least, which the budget widens round a large work */
const halfPitch = 0.03
/** Caen stone, as the Normans shipped it across the Channel for their abbeys: a fine, creamy limestone, weathered and pitted */
const caen: Stone = {
  base: hsl.integer(86, 30, 82),
  cloud: hsl.integer(80, 30, 72),
  banding: 0.12,
  pits: 0.55,
  polish: 0.04,
  flecks: {
    amount: 0.2,
    color: hsl.integer(70, 22, 60),
    size: 900,
  },
}
/** gray-green lichen crusting the stone in patches */
const lichen: Stone = {
  base: hsl.integer(112, 18, 62),
  cloud: hsl.integer(95, 22, 46),
  polish: 0,
  flecks: {
    amount: 0.6,
    color: hsl.integer(90, 40, 72),
    size: 1800,
  },
}
/** The zigzag of a roll round an opening of `halfWidth` × `halfHeight`, clockwise from the top left corner: on every member from the miter to the next, alternating out and in past the opening as many times as `counts` has for that member, an even number, each miter met halfway between, so the zigzags run on round the corners. */
function zigzag(halfWidth: number, halfHeight: number, {inner, outer}: typeof rolls[number], counts: ReadonlyArray<number>) {
  const middle = (inner + outer) / 2
  const points: Array<PlanePoint> = []
  const members = [
    {
      from: [-1, 1],
      to: [1, 1],
      out: [0, 1],
    },
    {
      from: [1, 1],
      to: [1, -1],
      out: [1, 0],
    },
    {
      from: [1, -1],
      to: [-1, -1],
      out: [0, -1],
    },
    {
      from: [-1, -1],
      to: [-1, 1],
      out: [-1, 0],
    },
  ] as const
  for (const [member, {from, to, out}] of members.entries()) {
    const start = [from[0] * (halfWidth + middle), from[1] * (halfHeight + middle)] as const
    const end = [to[0] * (halfWidth + middle), to[1] * (halfHeight + middle)] as const
    const count = counts[member]
    for (let index = 0; index < count; index++) {
      const t = index / count
      const [x, y] = [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t]
      if (index === 0) {
        points.push([x, y])
        continue
      }
      // Odd points out, even ones in, both measured from the middle the miters lie at.
      const offset = (index % 2 ? outer : inner) - middle
      points.push([x + out[0] * offset, y + out[1] * offset])
    }
  }
  points.push(points[0])
  return points
}
/** The direction of the vector, or nothing for one too short to have any. */
function normalized(x: number, y: number) {
  const length = Math.hypot(x, y)
  return length > 1e-9 ? [x / length, y / length] as const : undefined
}
/**
 * A roll bent along the points, rounded over the top and sinking into the stone at its sides, like `tube`, but mitered: at every bend its section widens by as much as the bend takes, so a sharp zigzag keeps its thickness instead of pinching at every point.
 */
function mitredRoll(path: ReadonlyArray<PlanePoint>, radius: number, rest: RestingSurface, sides: number) {
  const closed = path.length > 2 && path[0][0] === path.at(-1)![0] && path[0][1] === path.at(-1)![1]
  const bends = path.map((point, index) => {
    const before = path[index > 0 ? index - 1 : (closed ? path.length - 2 : 0)]
    const after = path[index < path.length - 1 ? index + 1 : (closed ? 1 : path.length - 1)]
    const incoming = normalized(point[0] - before[0], point[1] - before[1]) ?? normalized(after[0] - point[0], after[1] - point[1])!
    const outgoing = normalized(after[0] - point[0], after[1] - point[1]) ?? incoming
    const left = [-incoming[1], incoming[0]] as const
    const bisector = normalized(left[0] - outgoing[1], left[1] + outgoing[0]) ?? left
    return {
      across: bisector,
      scale: 1 / Math.max(0.35, bisector[0] * left[0] + bisector[1] * left[1]),
    }
  })
  return sheet(path.length - 1, sides + 2, (column, row) => {
    const [x, y] = path[column]
    const {across: [nx, ny], scale} = bends[column]
    const side = Math.min(sides, Math.max(0, row - 1))
    const angle = (side / sides - 0.5) * Math.PI
    const offset = Math.sin(angle) * radius * scale
    const [px, py] = [x + nx * offset, y + ny * offset]
    const sunk = row === 0 || row === sides + 2
    return [px, py, sunk ? rest(px, py) - 0.002 : rest(px, py) + Math.cos(angle) * radius]
  }, {
    kind: 1,
    cavity: (_, row) => (row === 0 || row === sides + 2 ? 1 : Math.abs(row - 1 - sides / 2) / (sides / 2) * 1.2 - 0.6),
  })
}
/** A quatrefoil boss of stone, its outline in `steps` points, standing on the chevrons over a corner. */
function bossPart(steps: number) {
  return relief(quatrefoil(0.019, steps), 0.005, {
    bevel: 0.0025,
    kind: 3,
  })
}
/** A quatrefoil: four round lobes, `radius` out. */
function quatrefoil(radius: number, steps: number): Array<PlanePoint> {
  return Array.from({length: steps}, (_, index) => {
    const angle = index / steps * Math.PI * 2 + Math.PI / 4
    const lobe = radius * (0.68 + 0.32 * Math.abs(Math.cos(angle * 2)) ** 0.7)
    return [Math.cos(angle) * lobe, Math.sin(angle) * lobe]
  })
}

/** A Norman arch moulding round the work in weathered Caen stone: a roll at the sight edge, two rolls bent into chevrons along a sunk field, a band of billets and a quatrefoil boss on every corner. */
export default class ChevronFrame extends PortraitFrame {
  override readonly description = 'Cold stone and long shadows, as the Normans carved their doorways: weathered Caen stone, creamy and pitted, a roll at the sight edge, then two rolls bent into deep chevrons zigzagging along a sunk field, unbroken round the corners, a band of square billets outside them and a quatrefoil boss on every corner, gray-green lichen creeping into the hollows.'
  override readonly front = Math.max(profile.front, billetBand.z + 0.0055, field.z + 0.003 + 0.0075)
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'heavy'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(84, 26, 76)
  override readonly title = 'Norman chevron'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    const moulding = sweepProfile(profile, halfWidth, halfHeight)
    const fixed = moulding.values().reduce((sum, part) => sum + triangles(part), 0)
    const lying: RestingSurface = () => field.z + 0.0004
    // The billets first, then the bosses, then as many chevrons as the frame’s own budget leaves, the same in every graphics mode.
    const billets = place(block(0.012, billetBand.to - billetBand.from - 0.002, 0.0055, {kind: 2}), along(halfWidth, halfHeight, (billetBand.from + billetBand.to) / 2, billetBand.z, {
      spacing: 0.025,
      limit: 220,
    }))
    // Standing on the rolls where they turn the corner.
    const boss = place(bossPart(32 * detail), corners(halfWidth, halfHeight, (field.from + field.to) / 2, field.z + 0.003))
    const plainBoss = bossPart(32)
    const left = frameTriangleBudget - fixed - triangles(billets) - 4 * triangles(plainBoss)
    plainBoss.dispose()
    // Every segment of a roll costs its sides and the two rows sunk into the field, two triangles each.
    const perSegment = (5 + 2) * 2 * rolls.length
    // Both rolls take the same count on a member, so they run parallel.
    const middle = rolls.reduce((sum, {inner, outer}) => sum + (inner + outer) / 2, 0) / rolls.length
    const memberLengths = [halfWidth, halfHeight, halfWidth, halfHeight].map(half => 2 * (half + middle))
    // An even count on every member, so the zigzag meets the miter halfway between its points; wider apart where the budget runs short.
    let pitch = halfPitch
    const countsAt = () => memberLengths.map(length => Math.max(2, Math.round(length / pitch / 2) * 2))
    while (countsAt().reduce((sum, count) => sum + count, 0) * perSegment > left) {
      pitch *= 1.03
    }
    const counts = countsAt()
    const chevrons = rolls.map(roll => mitredRoll(zigzag(halfWidth, halfHeight, roll, counts), rollRadius, lying, 5 * detail))
    const merged = mergeGeometries(chevrons)
    for (const part of chevrons) {
      part.dispose()
    }
    return assembleFrame([
      ...moulding,
      [0, merged],
      [0, billets],
      [0, boss],
    ])
  }

  protected override createMaterials() {
    return [new FrameStoneMaterial({
      stone: caen,
      inlays: [{
        stone: lichen,
        // Lichen settles in the hollows and creeps out from them in patches.
        mask: surface => {
          const p = surface.position
          const patches = mx_noise_float(p.mul(46).add(2.2)).add(mx_noise_float(p.mul(170).add(9.1)).mul(0.35))
          return patches.add(surface.cavity.mul(0.4)).smoothstep(0.55, 0.8).mul(0.8).mul(visibleDetail(footprintOf(surface), 0.002).mul(0.5).add(0.5))
        },
      }],
      // Weathered: the arrises worn soft and the faces eroded in shallow scoops.
      relief: surface => {
        const p = surface.position
        return mx_noise_float(vec3(p.mul(110))).mul(0.00035).add(mx_noise_float(p.mul(520).add(4.4)).mul(0.00006).mul(visibleDetail(footprintOf(surface), 0.002)))
      },
    })]
  }
}
