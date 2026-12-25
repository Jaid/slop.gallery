import type {Vector3} from 'three/webgpu'

import {DEGREES_TO_RADIANS as degrees, smoothstep} from 'math'

import {v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'

const {abs, cos, floor, max, min, sin} = Math

/** The two sides of a wave: the one toward her and the hollow one. */
export type Side = 'back' | 'face'

/** What the sea does somewhere around her. */
export type Tide = {
  /** how far a wave is thrown over there, from 0 for one that only rises to an edge to 1 for one that plunges */
  curl: number
  height: number
  /** how far it stands from the middle */
  radius: number
}

const fraction = (x: number) => x - floor(x)
const mix = (from: number, to: number, share: number) => from + (to - from) * share
/** a number between 0 and 1 for each whole one */
const chance = (index: number, seed: number) => fraction(sin(index * 127.1 + seed * 311.7) * 43_758.5453)
/** the round back of a strand, 0 in the cuts beside it */
const round = (place: number, fullness: number) => (1 - abs(2 * fraction(place) - 1) ** fullness) ** 0.62

/** how far the water reaches */
export const shore = 1.42
/** the height of calm water at a distance from the middle */
const calm = [[0, 0.56], [0.27, 0.5], [0.45, 0.385], [0.6, 0.3], [0.72, 0.245], [0.82, 0.205], [0.92, 0.173], [1.01, 0.146], [1.1, 0.125], [1.18, 0.104], [1.26, 0.082], [1.33, 0.062], [1.39, 0.038], [shore, 0.012]]
/** how much less of a turn the water has made at a distance from the middle than at the shore. It leaves her in a slow vortex, which has come to rest where the waves break. */
export const twist = (radius: number) => -(max(0, 1.24 - radius) ** 1.25)
/** the direction of the water on its way from the foot of a wave to the edge of its lip, in degrees from the way out: for a wave that only rises, and for one that plunges */
const climb = [[0, 94, 98], [0.12, 100, 112], [0.26, 102, 118], [0.37, 100, 108], [0.46, 94, 80], [0.55, 86, 44], [0.65, 78, 12], [0.75, 71, -16], [0.85, 65, -52], [0.93, 61, -90], [1, 60, -125]]
/** half as thick as a wave of one meter is on that way, without its foot */
const sheet = [[0, 0.055], [0.35, 0.05], [0.55, 0.037], [0.75, 0.024], [0.9, 0.017], [1, 0.014]]
/** how far the foot of a wave reaches from its middle, and how much of that is left on the way up */
const foot = {
  back: {
    breadth: 0.5,
    left: (t: number) => max(0, 1 - (t / 0.7) ** 0.7) ** 1.25,
  },
  face: {
    breadth: 0.24,
    left: (t: number) => max(0, 1 - (t / 0.55) ** 0.6) ** 1.6,
  },
}
/** from where on the edge of a lip rounds off */
const edge = 0.92
/** steps in which the way up is measured */
const walk = 100

/** One line of water, from under her body out to the shore. On its way it climbs the back of a wave, falls over its lip and comes back down in its hollow. Where the sea is calm, that detour lies flat. */
export default class Current {
  /** how far around it reaches the shore */
  readonly turn: number
  /** where a wave begins and where it ends, from the middle */
  readonly wave: Readonly<Record<Side, number>>
  /** how deep it lies in a cut between two strands, 0 on their backs */
  private readonly cut: number
  private readonly isJoining: boolean
  private readonly path: Array<readonly [out: number, up: number]> = [[0, 0]]
  /** how far the edge of the lip has come */
  private readonly reach: number
  /** whether there is a wave, gradually */
  private readonly risen: number

  /** `place` counts the strands around her. Only a fine mesh can show the streaks within one. */
  constructor(place: number, strands: number, turn: number, private readonly tide: Tide, isFine: boolean) {
    const {curl, height, radius} = tide
    const line = Math.round(place) % strands
    this.turn = turn
    this.wave = {
      back: radius - foot.back.breadth,
      face: radius + foot.face.breadth,
    }
    this.risen = smoothstep(0.02, 0.3, height)
    // Toward the shore, every other strand joins its neighbor.
    this.isJoining = line % 2 === 1
    const streaks = isFine ? 0.13 * (1 - round(place * 4, 1.6)) * round(place, 2.4) : 0
    this.cut = (1 - round(place, 1.9) + streaks) * (this.isJoining ? 0.45 + 0.4 * chance(line, 5) : 0.75 + 0.25 * chance(line, 5))
    // The edge of the lip is torn like her flukes.
    const torn = (0.5 + 0.34 * sin(17 * turn + 2 + 1.3 * sin(5 * turn)) + 0.16 * sin(23 * turn + sin(7 * turn))) ** 1.4
    this.reach = 1 - curl * (0.105 * torn + 0.04 * (0.5 + 0.5 * sin(9 * turn + 1)) + 0.022 * this.cut)
    for (let i = 0; i < walk; i++) {
      const direction = this.direction((i + 0.5) / walk)
      const [out, up] = this.path[i]
      this.path.push([out + cos(direction), up + sin(direction)])
    }
    const scale = height / max(...this.path.map(([, up]) => up))
    this.path = this.path.map(([out, up]) => [out * scale, up * scale])
  }

  /** how far from the middle of the sheet a side of the wave is, at a share of the way to the edge of its lip */
  half(share: number, side: Side) {
    const {height} = this.tide
    const t = share * this.reach
    const rounded = share > edge ? max(0, 1 - ((share - edge) / (1 - edge)) ** 2) ** 0.5 : 1
    const thin = max(0.012, interpolate(sheet, t)[0] * height ** 0.5)
    const {breadth, left} = foot[side]
    // The hollow is combed all the way up. On the back, the strands almost close toward the crest.
    const deep = side === 'back' ? 0.009 + 0.019 * (1 - smoothstep(0.15, 0.5, t)) : min(0.034, thin * 0.9)
    return mix(thin * rounded, breadth, left(t)) - deep * this.cut * smoothstep(0, 0.14, t) * rounded
  }

  /** the middle of the wave at a share of the way to the edge of its lip */
  middle(share: number) {
    const {height, radius} = this.tide
    const t = share * this.reach
    const low = min(walk - 1, floor(t * walk))
    const [out, up] = [0, 1].map(axis => mix(this.path[low][axis], this.path[low + 1][axis], t * walk - low))
    // It runs on around her as it climbs.
    return this.spot(this.turn + twist(radius) + 0.2 * height * t ** 1.6, radius + out, interpolate(calm, radius)[0] + up)
  }

  /** Brings a point of a side of the wave to rest on the calm water, as far as there is no wave. `stand` is where it would be at its full height. */
  settle(stand: Vector3, share: number, side: Side) {
    const {radius} = this.tide
    const flat = mix(this.wave[side], radius, share)
    // Its foot starts where the calm water ends, which has turned less or more by then.
    const near = 1 - smoothstep(0, 0.3, share)
    const wide = mix(1, this.stretch(flat), near)
    stand.applyAxisAngle(v(0, 1, 0), (twist(flat) - twist(radius)) * near)
    stand.x *= wide
    stand.z *= wide
    stand.y = mix(this.still(this.wave[side]).y, stand.y, smoothstep(0, 0.24, share))
    return this.still(flat).lerp(stand, this.risen)
  }

  /** The surface where nothing rises. */
  still(radius: number) {
    const turn = this.turn + twist(radius)
    const heave = (0.5 + 0.5 * sin(5 * turn + 4.6 * radius + 0.8)) ** 1.6 * smoothstep(0.25, 0.6, radius) * (1 - smoothstep(1.2, 1.35, radius))
    // The cuts run out before the shore.
    const cut = this.cut * smoothstep(0.1, 0.5, radius) * (1 - smoothstep(this.isJoining ? 1.05 : 1.12, this.isJoining ? 1.25 : 1.4, radius))
    return this.spot(turn, radius * this.stretch(radius), interpolate(calm, radius)[0] + 0.05 * (heave - cut))
  }

  private direction(t: number) {
    const [rising, plunging] = interpolate(climb, t)
    return mix(rising, plunging, this.tide.curl) * degrees
  }

  private spot(turn: number, radius: number, y: number) {
    return v(sin(turn) * radius, max(0, y), cos(turn) * radius)
  }

  /** The shore isn’t a circle. */
  private stretch(radius: number) {
    return 1 + smoothstep(1.1, 1.36, radius) * (0.02 * sin(3 * this.turn + 0.6) + 0.012 * sin(8 * this.turn + 2) - 0.009 * (this.isJoining ? 0 : this.cut))
  }
}
