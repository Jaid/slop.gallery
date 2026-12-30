import type Batch from './Batch.ts'
import type {Vec3} from 'math'
import type {Color} from 'three/webgpu'

import {clamp} from 'math'

import {wallFace} from '#src/lib/gallery/architectureDimensions.ts'
import stairs, {stairFlights, stairTurn as turn} from '#src/lib/gallery/staircase.ts'
import {stairHeadroom} from '#src/lib/gallery/stairs/StairFlight.ts'

import {range} from './Batch.ts'

export const [upper, lower] = stairFlights
export const ceiling = stairHeadroom - 0.1
export const sides = [-1, 1]
export const steps = stairFlights.flatMap(flight => {
  // Each riser belongs to the nose ABOVE it. The first is on the entry sill; the first of the return is the edge of the semicircle itself.
  const heads = [flight.headBlock(), ...flight.blocks.filter(block => block.tread).slice(0, -1)]
  return heads.map(({position, top}, i) => {
    const {direction, width, run, rise} = flight
    const x = position[0] + direction * run / 2
    return {
      entry: i === 0,
      onTurn: flight === lower && i === 0,
      width,
      run,
      rise,
      top,
      index: i + (flight === upper ? 0 : upper.count),
      /** Across is positive toward the tight, inner side; forward is positive out over the next tread. */
      at(across: number, forward: number, height: number): Vec3 {
        return [x + direction * forward, top + height, position[2] + direction * across]
      },
    }
  })
})
export type Step = typeof steps[number]
export type Section = ReadonlyArray<readonly [number, number, (Color | number)?]>

/** A section of a tread, nosing or riser, from its back edge toward the foot of the stairs. */
export function cross(batch: Batch, step: Step, section: Section, half = step.width / 2 - wallFace) {
  batch.patch([-half, half], section, (across, [forward, height, tone]) => ({
    point: step.at(across, forward, height),
    tone,
    grain: [across, forward - height],
  }))
}

/** Across each wedge, 0 at the outer wall, 1 at the inner. The arcs are NOT concentric. */
export function bend(angle: number, fraction: number, height = 0): Vec3 {
  const [x, z] = turn.point(angle, turn.outerRadius + (turn.innerRadius - turn.outerRadius) * fraction)
  return [x, turn.top + height, z]
}

/** Width projected on the normal to the two arcs at a cut. */
export const span = (angle: number) => turn.outerRadius - turn.innerRadius - (turn.outerCenterZ - turn.innerCenterZ) * Math.cos(angle)

/** Let a narrow strip into the landing, a fixed distance from either wall. Both edges bevel down into the joints between wedges. */
export function stringing(batch: Batch, side: number, from: number, to: number) {
  batch.patch([from - 0.004, from, to, to + 0.004], range(64, Math.PI), (d, a) => ({
    point: bend(a, side > 0 ? 1 - d / span(a) : d / span(a), d === from || d === to ? 0.002 : -0.003),
  }), {flip: side > 0})
}

/** Fans of sawn stone or staves, with a small beveled joint at each cut. The grain and cut change at the joint. */
export function fan(batch: Batch, pieces: number, lanes: ReadonlyArray<readonly [fraction: number, shade: number]>) {
  const pitch = Math.PI / pieces
  const angles = range(Math.ceil(48 / pieces), pitch - 0.005).map(a => a + 0.0025)
  for (let i = 0; i < pieces; i++) {
    const lightness = 1 + Math.sin(i * 35.4) * 0.16
    batch.patch(lanes, [0, ...angles, pitch], ([u, shade], a) => {
      const angle = i * pitch + a
      const seam = a === 0 || a === pitch
      const r = turn.outerRadius + (turn.innerRadius - turn.outerRadius) * u
      return {
        point: bend(angle, u, seam && angle > 1e-6 && angle < Math.PI - 1e-6 ? -0.003 : 0),
        tone: shade * (seam ? 0.12 : lightness),
        grain: [u * span(angle), r * (a - pitch / 2)],
      }
    })
  }
}

/** Level aprons at the feet of the flights: the last tread and, downstairs, the short exit landing as well. */
export function aprons(batch: Batch, exitTone = 1) {
  for (const flight of stairFlights) {
    const [x, y, z] = flight.end
    const length = flight.run + flight.exitLanding
    const half = flight.width / 2
    batch.patch([-half, half], [-length, 0], (u, s) => ({
      point: [x + flight.direction * s, y, z + flight.direction * u],
      grain: [u, s],
      tone: flight === lower ? exitTone : 1,
    }))
  }
}

/** Distance along a side starts at the entrance to the turn: negative on the way in, past `arc` on the way out. */
export class Flank {
  readonly arc: number
  readonly center: number
  readonly end: number
  readonly radius: number
  readonly start = -upper.length
  readonly stations: Array<number>

  constructor(readonly inner: boolean) {
    this.center = inner ? turn.innerCenterZ : turn.outerCenterZ
    this.radius = inner ? turn.innerRadius : turn.outerRadius
    this.arc = Math.PI * this.radius
    this.end = this.arc + lower.length
    this.stations = [this.start, ...range(inner ? 30 : 48, this.arc), this.end]
  }

  grade(s: number) {
    return turn.top + upper.grade * Math.min(s, 0) + lower.grade * Math.max(s - this.arc, 0)
  }

  /** The stringer rakes with the nosings, not the shallower ceiling. It levels off at each door sill and meets the bend without a cut end. */
  molding(batch: Batch, section: Section, crown = false) {
    const start = this.start + upper.entryLanding
    const end = this.end - lower.exitLanding
    const stations = crown ? this.stations : [this.start, start, ...this.stations.slice(1, -1), end, this.end]
    const base = (s: number) => turn.top - upper.rise / upper.run * Math.min(0, Math.max(start, s)) - lower.rise / lower.run * Math.max(0, Math.min(end, s) - this.arc)
    // Return the section into the wall at the two portals, leaving no hollow profile on show.
    const set = [this.start, this.start + 0.09, this.start + 0.16, ...stations.slice(1, -1), this.end - 0.16, this.end - 0.09, this.end]
    batch.patch(section, set, ([d, h, tone], s) => ({
      point: this.point(s, s === this.start || s === this.end ? wallFace : (d === wallFace ? wallFace - 0.004 : d), h + (crown ? this.grade(s) + ceiling : base(s))),
      tone,
      grain: [s, h + d],
    }), {flip: !this.inner})
  }

  /** A true offset of the wall, measured in the plane normal to it (also around the landing). */
  point(s: number, depth: number, y: number): Vec3 {
    const angle = clamp(s / this.radius, 0, Math.PI)
    const r = this.radius + (this.inner ? depth : -depth)
    return [stairs.turnX + Math.sin(angle) * r + Math.min(0, s, this.arc - s), y, this.center - Math.cos(angle) * r]
  }
}

export const flanks = [new Flank(false), new Flank(true)]

/** Roof closed right up to the walls and the lintels, with plumb cuts where the pitch changes. */
export function soffit(batch: Batch, tone: number) {
  for (const flight of stairFlights) {
    const [x, y, z] = flight.start
    const half = flight.width / 2
    const lip = flight === upper ? 0 : flight.length
    batch.patch([-half, half], [0, flight.length], (u, s) => ({
      point: [x + flight.direction * s, y + flight.grade * s + ceiling, z + flight.direction * u],
      tone,
      grain: [s, u],
    }), {flip: true})
    batch.patch([-half, half], [ceiling, stairHeadroom + 0.1], (u, h) => ({
      point: [x + flight.direction * lip, y + flight.grade * lip + h, z + flight.direction * u],
      tone,
      grain: [u, h],
    }), {flip: flight === lower})
  }
  batch.patch([0, 1], range(64, Math.PI), (u, a) => ({
    point: bend(a, u, ceiling),
    tone,
    grain: [a * turn.radius, u * 4],
  }), {flip: true})
}

/** Turned sections under the existing stair lamp. The profile runs from the center outward. */
export function fixture(batch: Batch, section: Section) {
  batch.patch(range(48, Math.PI * 2).slice(0, -1), section, (angle, [r, drop, tone]) => ({
    point: [stairs.turnX + 2.55 + r * Math.cos(angle), turn.top + ceiling - drop, stairs.z + 1.52 + r * Math.sin(angle)],
    grain: [angle * 0.45, r + drop],
    tone,
  }), {
    loop: true,
    flip: true,
  })
}
