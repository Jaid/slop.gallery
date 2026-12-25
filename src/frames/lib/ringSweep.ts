import type {LoopPoint} from './loopSweep.ts'

import {clamp} from 'math'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {creased} from './bodies.ts'
import {frameShapeAttribute, ornamentMember} from './frameGeometry.ts'

/** a place on the way round, clockwise from the middle of the top */
export type RingPlace = {
  /** how far along the way it is at the opening’s edge, as a share of the whole */
  share: number
  /** where the way would run if its corners had no radius to turn round: on them, the middle they turn about */
  spine: readonly [x: number, y: number]
  /** how far the way has run straight so far, in meters */
  straight: number
  /** how far it has turned, in radians, which is also which way is out from the picture there, clockwise from straight up */
  turned: number
}
/** a point of the section: how far out past the opening, how far forward, how hollow, and the coordinate the material finds across the section, by default the meters from its first point */
export type RingPoint = readonly [...LoopPoint, across?: number]

export type RingOptions = {
  /** how many pieces a corner is cut into */
  corner?: number
  /** how far two faces may turn from each other and still be shaded as one surface, in radians */
  crease?: number
  /** which ornament it counts as */
  kind?: number
  /** the most pieces half a side is cut into, and how long each is otherwise, in meters */
  most?: number
  piece?: number
  /** the radius of the corners at the opening’s edge */
  round: number
}

/** how long the way round is that a ring runs straight, without its corners */
export const ringStraight = (halfWidth: number, halfHeight: number, round: number) => 4 * (halfWidth + halfHeight - 2 * round)

/** The stations of a ring: pieces along the sides, finer ones round the corners. */
export function ringPlaces(halfWidth: number, halfHeight: number, {corner = 8, most = 12, piece = 0.1, round}: RingOptions): Array<RingPlace> {
  const [a, b] = [Math.max(0, halfWidth - round), Math.max(0, halfHeight - round)]
  const total = 4 * (a + b) + Math.PI * 2 * round
  const places: Array<RingPlace> = []
  let [px, py] = [0, b]
  let straight = 0
  let turned = 0
  const add = () => places.push({
    share: (straight + turned * round) / total,
    spine: [px, py],
    straight,
    turned,
  })
  const run = (dx: number, dy: number) => {
    const length = Math.abs(dx + dy)
    const steps = clamp(Math.ceil(length / piece), 1, most)
    const from = [px, py, straight] as const
    for (let i = 1; i <= steps; i++) {
      px = from[0] + dx * i / steps
      py = from[1] + dy * i / steps
      straight = from[2] + length * i / steps
      add()
    }
  }
  add()
  run(a, 0)
  // Every side but the top runs through its middle, which gets a station of its own.
  for (const [i, [dx, dy]] of [[0, -b], [-a, 0], [0, b], [a, 0]].entries()) {
    for (let j = 1; j <= corner; j++) {
      turned = (i + j / corner) * Math.PI / 2
      add()
    }
    run(dx, dy)
    if (i < 3) {
      run(dx, dy)
    }
  }
  return places
}

/** Where a point `reach` meters out past the opening lies in the frame’s plane, at a place of a ring with corners of the radius `round`. */
export const ringPoint = ({spine: [px, py], turned}: RingPlace, reach: number, round: number) => [px + Math.sin(turned) * (round + reach), py + Math.cos(turned) * (round + reach)] as const

/** The section pushed out by `by` meters square to its own outline, for a layer around it, like the fuzz of wool. */
export function puffed(points: ReadonlyArray<RingPoint>, by: number): Array<RingPoint> {
  return points.map(([r, z, ...rest], i) => {
    const [ar, az] = points[Math.max(0, i - 1)]
    const [br, bz] = points[Math.min(points.length - 1, i + 1)]
    const length = Math.hypot(br - ar, bz - az) || 1
    return [r - (bz - az) / length * by, z + (br - ar) / length * by, ...rest] as const
  })
}

/**
 * A soft moulding that runs round the picture in one piece, its corners round instead of mitered, like a sweater’s yoke, a wreath or a garland. `section` gives its points from the picture outward for every place on the way.
 *
 * It is an ornament, whose attributes tell a material where on the way a point lies, for patterns with whole repeats at any radius: `along` is how far the way has run straight, `reach` how far it has turned, `openingHalf` the length of all its straight runs and `across` the section’s own coordinate. {@link ringPhase} in the materials puts them together.
 */
export function ringSweep(halfWidth: number, halfHeight: number, section: (place: RingPlace) => ReadonlyArray<RingPoint>, options: RingOptions) {
  const {crease = 1.2, kind = 0, round} = options
  const places = ringPlaces(halfWidth, halfHeight, options)
  const total = ringStraight(halfWidth, halfHeight, round)
  const rows = places.map(place => {
    let run = 0
    const points = section(place)
    return points.map(([r, z, cavity = 0, across], i) => {
      if (i) {
        run += Math.hypot(r - points[i - 1][0], z - points[i - 1][1])
      }
      const [px, py] = ringPoint(place, r, round)
      return [px, py, z, place.straight, across ?? run, place.turned, cavity] as const
    })
  })
  const position: Array<number> = []
  const uv: Array<number> = []
  const shape: Array<number> = []
  for (let station = 0; station < rows.length - 1; station++) {
    for (let point = 0; point < rows[0].length - 1; point++) {
      for (const [ds, dp] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
        const [px, py, pz, straight, across, turned, cavity] = rows[station + ds][point + dp]
        position.push(px, py, pz)
        uv.push(straight, across)
        shape.push(ornamentMember + kind, turned, cavity, total)
      }
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(new Float32Array(position.length), 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setAttribute(frameShapeAttribute, new Float32BufferAttribute(shape, 4))
  return creased(geometry, crease)
}
