import type {PlanePoint} from '../lib/ornaments.ts'

import {degreesToRadians, vec2} from 'math'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {creased} from '../lib/bodies.ts'
import {arc} from '../lib/cookies/cutters.ts'
import {frameShapeAttribute, ornamentMember} from '../lib/frameGeometry.ts'
import {ringPlaces} from '../lib/ringSweep.ts'

/** the pan’s section, from the picture outward */
export type PanSection = {
  points: ReadonlyArray<PlanePoint>
  /** how far along the section its rim reaches out furthest, behind which lies its outside */
  rim: number
}

/** how far out past the picture the rim reaches */
export const reach = 0.1495
/** where the pan’s floor lies, in front of the frame’s middle */
export const floor = -0.0565
/** how far out past the picture the bead pressed up round it ends */
export const beadReach = 0.0065
/** how round the pan’s corners are where the floor ends */
export const round = 0.024
/** how round the wall rises out of the floor and how high it stands before the rim starts */
const bend = 0.0065
const wall = 0.0245
/** how far the wall leans out, in degrees */
const flare = 25
/** how thick the rim is rolled over its wire */
const roll = 0.0052
/** how thick the sheet is */
const gauge = 0.0014
const [lean, rise] = [Math.cos(degreesToRadians(flare)), Math.sin(degreesToRadians(flare))]
/** how far out past the foot of the wall the wall ends */
const top = bend * lean + (wall - bend * (1 - rise)) * rise / lean
/** how far out past the picture the floor ends */
export const foot = reach - top - roll * lean - roll
/** how far along a section each of its points lies */
const runsOf = (points: ReadonlyArray<PlanePoint>) => {
  let run = 0
  return points.map((point, i) => {
    run += i ? vec2.distance(points[i - 1], point) : 0
    return run
  })
}

/** The section of the pan: a bead pressed up round the picture, the floor, the wall and the rim rolled over a wire, and its underside as far back in as anybody could see. */
export function panSection(detail = 1): PanSection {
  const points: ReadonlyArray<PlanePoint> = [
    ...arc(0.0008, floor + 0.0012, 0.005, 195, 8, 4 * detail),
    [beadReach, floor],
    ...arc(foot, floor + bend, bend, -90, -flare, 3 * detail),
    ...arc(foot + top + roll * lean, floor + wall - roll * rise, roll, 180 - flare, -75, 7 * detail),
    [foot + bend * lean + gauge, floor + bend * (1 - rise) - gauge / 2],
    [foot, floor - gauge],
    [foot - 0.012, floor - gauge],
  ]
  const furthest = Math.max(...points.map(([r]) => r))
  return {
    points,
    rim: runsOf(points)[points.findLastIndex(([r]) => r > furthest - 1e-6)],
  }
}

/**
 * Sweeps the pan round the picture. Unlike a `ringSweep`, its corners stay as tight as those of a real one: nearly square round the picture and {@link round} where the floor ends.
 *
 * It is an ornament whose attributes tell its material where a point lies: `openingHalf` how far out past the picture, `across` how far along the section and `reach` how far the way has turned, in radians.
 */
export function panSweep(halfWidth: number, halfHeight: number, {points}: PanSection, detail = 1) {
  const places = ringPlaces(1, 1, {
    corner: 8 * detail,
    most: 1,
    piece: 1,
    round: 0,
  })
  const runs = runsOf(points)
  const position: Array<number> = []
  const uv: Array<number> = []
  const shape: Array<number> = []
  const corner = (station: number, point: number) => {
    const {spine: [sx, sy], straight, turned} = places[station]
    const [r, z] = points[point]
    const turn = r < foot / 2 ? r + 0.0055 : round + r - foot
    position.push(sx * (halfWidth + r - turn) + Math.sin(turned) * turn, sy * (halfHeight + r - turn) + Math.cos(turned) * turn, z)
    uv.push(straight, runs[point])
    shape.push(ornamentMember, turned, 0, r)
  }
  for (let station = 0; station < places.length - 1; station++) {
    for (let point = 0; point < points.length - 1; point++) {
      for (const [ds, dp] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
        corner(station + ds, point + dp)
      }
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(new Float32Array(position.length), 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setAttribute(frameShapeAttribute, new Float32BufferAttribute(shape, 4))
  return creased(geometry, 1.2)
}
