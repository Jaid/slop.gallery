import type {PartyOffset} from '../lib/partySite.ts'

import {lerp} from 'math'

/** A bell’s bow knot doubles as its pivot, in the coordinates of its illustration. */
export const knotHeight = 0.49
/** Radius of the crystal of light that rings out behind a bell, in units of its illustration. */
export const echoRadius = 1.95
/** A radius around the knot that contains every swing and the whole crystal centered below it. */
export const clearance = knotHeight + echoRadius

/** The bell flies to its seat on a quadratic arc, rocks there on its note, then takes the same arc home. Times are seconds, offsets are meters in the site’s frame. */
export const flight = {
  opening: 0.58,
  ringing: 1.08,
  echo: 0.78,
  closing: 0.64,
  /** offset of the Bézier control point from the midpoint of the chord */
  lift: 0.54,
  out: 0.36,
} as const

export type CarolBell = {
  enter: number
  frequency: number
  hand: number
  /** The bell joins the bass on the final chord as well as sounding its own note. */
  harmonizes: boolean
  seat: PartyOffset
  size: number
  strike: number
}

// The first line of “Joy to the World”: an octave down the major scale, with the sixteenth-note pickup to “world” and the long last note.
const phrase = [[12, 0], [11, 1], [9, 1.75], [7, 2], [5, 3.5], [4, 4], [2, 5], [0, 6]] as const
const onBeat = (beat: number) => 0.65 + beat * 0.4
export const cadence = onBeat(phrase.at(-1)![1])
export const bells: ReadonlyArray<CarolBell> = phrase.map(([semitones, beat], index) => {
  const across = index / (phrase.length - 1) - 0.5
  const arch = Math.cos(across * 4.35)
  return {
    enter: index * 0.034,
    strike: onBeat(beat),
    harmonizes: [4, 7, 12].includes(semitones),
    frequency: 523.25 * 2 ** (semitones / 12),
    // The bells get larger as the notes get lower. Their horseshoe opens toward the observer, with room in the middle for the work.
    size: 0.32 - semitones * 0.008,
    seat: [across * 3.32, arch * 0.87 + 0.16, 0.26 + (1 - arch) * 0.45],
    hand: index % 2 ? -1 : 1,
  }
})

export const carillonDone = cadence + flight.ringing + flight.closing
/** The whole garland lifts together at a low site, so its lower notes clear the floor without flattening the arch. */
export const lowestInk = Math.min(...bells.map(({seat, size}) => seat[1] - clearance * size))

/** Where the knot hangs when the clapper strikes. Even a low muzzle or a party at floor level leaves room for the whole illuminated bell. */
export function bellSeat({seat: [along, up, out]}: CarolBell, floor: number): PartyOffset {
  return [along, up + Math.max(0, floor - lowestInk), out]
}

/** The control hull of the flight still to come. The bell returns to its origin, so during its return only the first `t` of the quadratic remains. Its scale follows the same parameter, down to zero at the origin. */
export function bellExtent(bell: CarolBell, floor: number, since: number): Array<PartyOffset> {
  if (since >= carillonDone) {
    return []
  }
  const remaining = Math.min(1, (carillonDone - since) / flight.closing)
  const t = remaining ** 2 * (3 - 2 * remaining)
  const start = [0, Math.max(0, floor), 0] as const
  const seat = bellSeat(bell, floor)
  const bend = [0, flight.lift, flight.out] as const
  // Split the quadratic at t. Its new middle control is t of the way from the origin to the old middle control. Its new end is the point reached at t.
  const middle = seat.map((value, axis) => lerp(start[axis], lerp(start[axis], value, 0.5) + bend[axis], t))
  const tip = seat.map((value, axis) => lerp(start[axis], value, t) + 2 * bend[axis] * t * (1 - t))
  const corners = ([x, y, z]: ReadonlyArray<number>, pad: number) => [-pad, pad].flatMap(dx => [-pad, pad].flatMap(dy => [-pad, pad].map((dz): PartyOffset => [x + dx, Math.max(floor, y + dy), z + dz])))
  const pad = clearance * bell.size * t
  // The size grows linearly with the curve parameter, so these three control boxes bound the whole swept sprite from any view.
  return [start, ...corners(middle, pad / 2), ...corners(tip, pad)]
}
