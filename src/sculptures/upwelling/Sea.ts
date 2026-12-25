import type Carving from '../lib/Carving.ts'
import type {Section} from '../lib/sections.ts'
import type {Side, Tide} from './Current.ts'

import {smoothstep} from 'math'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {between, samples, v} from '../lib/sections.ts'
import {track} from '../lib/track.ts'
import Current, {round, shore, twist} from './Current.ts'

const {abs, floor, max, min, PI, sin} = Math

type Wave = Tide & {
  /** where it is highest, in degrees counterclockwise from the entrance as seen from above */
  around: number
  /** how many degrees farther its crest has sunk into the calm, clockwise and counterclockwise */
  spans: readonly [behind: number, ahead: number]
}

/** They must not mirror each other. The great one tumbles over beside her. The other one starts at its foot, runs across the front beneath the newborn, only pitches forward and falls away on her other side. Her tail lies in calm water. */
const waves: ReadonlyArray<Wave> = [
  {
    around: 288,
    spans: [90, 62],
    curl: 1,
    height: 1.22,
    radius: 0.99,
  },
  {
    around: 12,
    spans: [60, 90],
    curl: 0.55,
    height: 0.84,
    radius: 1.04,
  },
]
const strands = 44
/** the stations across a strand of water, the first in the cut that parts it from the last one */
const stations = [0, 0.24, 0.76, 1]
const strandSteps = stations.length - 1
const columns = strands * strandSteps
/** how high the water stands under her */
const spring = 0.56
// The rows of the mesh, as shares of the ways from the middle to the foot of a wave, from there up to the edge of its lip, which is also the way back down, and on to the shore.
const mound = [0, 0.45, 0.72, 1]
const wall = [0, 0.06, 0.15, 0.25, 0.35, 0.44, 0.52, 0.6, 0.68, 0.76, 0.84, 0.91, 0.96, 0.99, 1]
const apron = [0, 0.4, 0.75, 0.93, 1]
/** the steps through these shares, each divided by the detail */
const refine = (values: ReadonlyArray<number>, detail: number) => samples((values.length - 1) * detail + 1, i => between(values, i / detail))
/** What the waves add up to for the water that reaches the shore in this direction, in radians. Where they stand, it has turned a bit less. */
const tideAt = (turn: number): Tide => {
  const direction = (turn + twist(1)) * 180 / PI
  const sum = {
    curl: 0,
    height: 0,
    radius: 0,
  }
  for (const {around, curl, height, radius, spans: [behind, ahead]} of waves) {
    const offset = ((direction - around) % 360 + 540) % 360 - 180
    const full = (1 - min(1, abs(offset) / (offset < 0 ? behind : ahead)) ** 2.2) ** 1.9
    const weight = full * height
    sum.height += weight
    sum.curl += weight * curl * smoothstep(0.1, 0.7, full)
    sum.radius += weight * radius
  }
  // In the calm, a wave would stand a meter from the middle.
  const still = 1e-3
  return {
    // What hardly rises has nothing to throw.
    curl: sum.curl / (sum.height + still) * smoothstep(0.08, 0.26, sum.height),
    height: sum.height,
    radius: (sum.radius + still) / (sum.height + still),
  }
}
/** how deep the water lies at a place across its strands, from 0 on their backs to 1 in the cuts beside them */
const strandDepth = (place: number) => 1 - round(place, 1.9)
/** The lines of water around her. They crowd where a wave rises, which so gets the triangles its lip needs, and no two strands are equally broad. */
const makeCurrents = (detail: number, depthAt: typeof strandDepth) => {
  const directions = samples(361, i => i / 180 * PI)
  let crowd = 0
  const crowds = directions.map(turn => {
    const before = crowd
    crowd += (1 + 1.3 * tideAt(turn).height) * (1 + 0.3 * sin(13 * turn + 1) + 0.15 * sin(23 * turn + 4))
    return before
  })
  const turnAt = track(directions.map((turn, i) => [crowds[i] / crowds.at(-1)! * strands, turn]))
  return samples(columns * detail, i => {
    const step = i / detail
    const strand = floor(step / strandSteps)
    const place = strand + between(stations, step - strand * strandSteps)
    const [turn] = turnAt(place)
    return new Current(place, strands, turn, tideAt(turn), depthAt(place))
  })
}
/** both sides of the waves, from their feet to the edges of their lips */
const raise = (currents: ReadonlyArray<Current>, detail: number): Record<Side, Array<Section>> => {
  const shares = refine(wall, detail)
  const middles = shares.map(share => currents.map(current => current.middle(share)))
  const side = (name: Side) => shares.map((share, i) => currents.map((current, k) => {
    const middle = middles[i][k]
    const up = middles[min(shares.length - 1, i + 1)][k].clone().sub(middles[max(0, i - 1)][k])
    const along = middles[i][(k + 1) % currents.length].clone().sub(middles[i].at(k - 1)!)
    // The foot spreads level. Above it, the sheet is as thick as it should be, however much it is bent.
    const level = v(-middle.x, 0, -middle.z).normalize()
    const out = level.lerp(up.cross(along).normalize(), smoothstep(0, 0.3, share)).normalize()
    return current.settle(middle.clone().addScaledVector(out, current.half(share, name) * (name === 'back' ? 1 : -1)), share, name)
  }))
  return {
    back: side('back'),
    face: side('face'),
  }
}
/** all of its surface, from under her body over the waves to the shore */
const flood = (detail: number, depthAt: typeof strandDepth) => {
  const currents = makeCurrents(detail, depthAt)
  const lie = (shares: ReadonlyArray<number>, from: (current: Current) => number, to: (current: Current) => number) => shares.map(share => currents.map(current => current.still(from(current) + (to(current) - from(current)) * share)))
  return {
    ...raise(currents, detail),
    inner: lie(refine(mound, detail), () => 0, ({wave}) => wave.back),
    outer: lie(refine(apron, detail), ({wave}) => wave.face, () => shore),
  }
}
/** some neighboring stations of every row */
const cut = (rows: ReadonlyArray<Section>, from: number, count: number) => rows.map(row => samples(count + 1, k => row[(from + k) % columns]))
/** The pieces that thrown things bounce off. They follow the bow of the waves, so their hollows stay open. */
const fill = (stone: Carving, {back, face, inner, outer}: ReturnType<typeof flood>) => {
  const stand = (rows: Array<Section>) => stone.slab(rows, rows.map(row => row.map(({x, z}) => v(x, 0, z))))
  const wide = 2 * strandSteps
  for (let from = 0; from < columns; from += 2 * wide) {
    stand(cut(inner, from, 2 * wide))
  }
  for (let from = 0; from < columns; from += wide) {
    stand(cut(outer, from, wide))
    const [backs, faces] = [back, face].map(rows => cut(rows, from, wide))
    const isCalm = max(...backs.flat().map(({y}) => y)) < 0.34
    const foot = isCalm ? wall.length : 3
    stand([...backs.slice(0, foot), ...faces.slice(0, foot).toReversed()])
    if (isCalm) {
      continue
    }
    for (const [bottom, top] of [[2, 4], [4, 6], [6, 8], [8, 10], [10, wall.length - 1]]) {
      stone.slab(backs.slice(bottom, top + 1), faces.slice(bottom, top + 1))
    }
  }
}

/** The whole sea in one skin without a seam. It wells up around her, runs outward, rises into waves that break away from her and comes to rest on the socket. */
export default class Sea extends CarvedSegment {
  override apply() {
    const {carving} = this.mesh
    const {back, face, inner, outer} = flood(carving.detail, place => this.getDepth(place))
    carving.weave([
      [v(0, spring, 0)],
      ...inner.slice(1),
      ...back.slice(1),
      ...face.toReversed().slice(1),
      ...outer.slice(1),
      outer.at(-1)!.map(({x, z}) => v(x, 0, z)),
      [v(0, 0, 0)],
    ], {sheared: true})
    // Thrown things bounce off the same water in every mesh, whatever `getDepth` adds to what shows.
    fill(carving, flood(1, strandDepth))
  }

  /** how deep the water that shows lies at a place across its strands */
  getDepth(place: number) {
    return strandDepth(place)
  }
}
