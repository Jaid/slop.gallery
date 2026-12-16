import type {Tween} from '#src/lib/tweens.ts'
import type {Saliency} from './saliency.ts'

import {clamp} from 'math'
import {mulberry32} from 'math/random'

import {ease} from '#src/lib/tweens.ts'

import feel from './feel.ts'

/** a point on a work in its texture coordinates, from 0 at its left and bottom edges to 1 at its right and top ones */
export type WorkPoint = {
  x: number
  y: number
}
/** a dart of the eye on to its next spot: how far it goes, in work sizes, and how many seconds it takes */
export type Dart = Readonly<{
  distance: number
  duration: number
}>

/** how a glance from one spot to the next runs, as an eye’s does: slow off the mark, fastest halfway, a little past the spot and back onto it */
const saccade: Tween = {
  curve: 'smooth',
  elasticness: 0.05,
  superellipse: 1,
}
/** how many of the spots it rested on last the eye remembers, which it is slow to look back at */
const remembered = 5
/** how far around a spot it rested on the eye is slow to look back at, as a share of the work’s size */
const recall = 0.2
/** how much of its memory of each spot is left as the eye rests on the next */
const forgetting = 0.65
/** how short a glance the eye rather skips, as a share of the work’s size: it looks on somewhere else instead of so close by */
const shortest = 0.06
/** how much a plain part of a work draws the eye all the same, on the scale of the saliency */
const plainness = 0.02
/** how far the rests spread around their middle, `feel.dwell`, as the standard deviation of their logarithm */
const dwellSpread = 0.4
/** how many seconds the eye takes to settle into its drift about a spot it came to rest on */
const settling = 0.25
/** how long the eye rests on its spot at least once it may skim on again after it was held there, as a share of `feel.dwell`, so it looks at it anew before it darts on */
const regard = 0.5
const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}

/**
 * Where an eye looks on a work over time as it takes it in: it rests on a spot for a while, drifting about it a little, then darts on to the next, the busy parts of the work drawing it far more than its plain ones once their {@link saliency} is known, and the spots it rested on lately far less. It likes to look on not too far from where it looks, but leaps across the work now and then. It looks at the work’s middle first and at its {@link interest} second, if it knows it by then. Held, like while the eye looks elsewhere, it lands on its spot and rests there until let go.
 * Everything it does it rolls from its seed, so the same seed on the same work looks the same way.
 */
export default class ScanPath {
  /** how many darts the eye set off on so far, the first from the work’s middle */
  darts = 0
  /** the middle of the work’s region of interest, where its main subject is, once known, which the eye darts to from the work’s middle, unless it lies so close by that the eye looked at it there already; it looks about as it would otherwise, also where it comes to know it only later */
  interest: WorkPoint | undefined
  /** where the eye looks */
  readonly point: WorkPoint = {
    x: 0.5,
    y: 0.5,
  }
  /** seconds since the eye came to rest on its spot, 0 while it darts on to the next */
  resting = 0
  /** how busy the work is where, which draws the eye, once its X-ray is there; it looks about at random before */
  saliency: Saliency | undefined
  /** how much the eye is at rest: 1 while it rests on a spot, down to 0 halfway through darting on to the next */
  settled = 1
  private clock = 0
  /** how far the eye darts on to its next spot, in work sizes, while it does */
  private distance = 0
  /** seconds the eye takes to dart on to its next spot, 0 while it rests */
  private duration = 0
  /** seconds the eye rests on its spot */
  private dwell: number
  private readonly from: WorkPoint = {
    x: 0.5,
    y: 0.5,
  }
  private readonly phases: ReadonlyArray<number>
  /** seconds since the eye set off for its next spot */
  private progress = 0
  private readonly random: () => number
  private readonly to: WorkPoint = {
    x: 0.5,
    y: 0.5,
  }
  private readonly visited: Array<WorkPoint & {weight: number}> = []

  /** The path of an eye over a work `width` × `height` meters, rolled from `seed`. */
  constructor(private readonly width: number, private readonly height: number, seed: number) {
    const state = mulberry32.create(seed)
    this.random = () => mulberry32.sample(state)
    this.phases = Array.from({length: 4}, () => this.random() * Math.PI * 2)
    // It looks at the work’s middle first, which it is slow to look back at like at any spot it rested on.
    this.remember(this.to)
    this.dwell = this.rollDwell()
  }

  /** the dart on to the next spot the eye makes right now, none while it rests */
  get dart(): Dart | undefined {
    return this.duration > 0 ? {
      distance: this.distance,
      duration: this.duration,
    } : undefined
  }

  /** the work’s size, the square root of its area, which distances on it are measured in */
  private get size() {
    return Math.sqrt(this.width * this.height)
  }

  /** Moves the eye on by `delta` seconds, keeping the middle of the spot it looks at, `radius` meters round, about half of that inside the work’s edges, and darting on only while `roaming`. */
  update(delta: number, radius: number, roaming = true) {
    const step = Math.max(0, delta)
    this.clock += step
    if (this.duration > 0) {
      this.progress += step
      const t = Math.min(1, this.progress / this.duration)
      const along = ease(saccade, t)
      // Swinging past a spot near an edge, it stops at the edge.
      this.point.x = this.inside(this.from.x + (this.to.x - this.from.x) * along, radius / this.width)
      this.point.y = this.inside(this.from.y + (this.to.y - this.from.y) * along, radius / this.height)
      this.settled = 1 - 4 * t * (1 - t)
      if (t < 1) {
        return
      }
      this.duration = 0
      this.resting = 0
      this.dwell = this.rollDwell()
      this.remember(this.to)
    }
    this.resting += step
    this.settled = 1
    // It drifts about the spot, easing into it as it comes to rest, so it doesn’t jump where it landed.
    const drift = feel.drift * radius * smoothstep(0, settling, this.resting)
    const [a, b, c, d] = this.phases
    const time = this.clock
    this.point.x = this.inside(this.to.x + drift * (Math.sin(time * 1.9 + a) * 0.6 + Math.sin(time * 3.7 + b) * 0.4) / this.width, radius / this.width)
    this.point.y = this.inside(this.to.y + drift * (Math.sin(time * 2.3 + c) * 0.6 + Math.sin(time * 3.1 + d) * 0.4) / this.height, radius / this.height)
    if (!roaming) {
      this.dwell = Math.max(this.dwell, this.resting + feel.dwell * regard)
    }
    if (this.resting < this.dwell) {
      return
    }
    Object.assign(this.from, this.point)
    Object.assign(this.to, this.darts === 0 && this.interesting(radius) || this.pick(radius))
    this.darts++
    this.distance = Math.hypot((this.to.x - this.from.x) * this.width, (this.to.y - this.from.y) * this.height) / this.size
    this.duration = Math.max(0.01, feel.saccade + feel.saccadeSpan * this.distance)
    this.progress = 0
    this.resting = 0
  }

  /** The coordinate kept at least half of `reach`, the spot’s radius in texture coordinates, inside the work, or in its middle where the spot is wider than that leaves room for. */
  private inside(value: number, reach: number) {
    const margin = Math.min(0.5, reach * 0.45)
    return clamp(value, margin, 1 - margin)
  }

  /** Where the eye looks at the work’s {@link interest}, kept inside the work like any spot, unless it isn’t known or lies no farther from the work’s middle than the eye rather glances, which it looked at there already. */
  private interesting(radius: number): WorkPoint | undefined {
    const {interest} = this
    if (!interest) {
      return
    }
    const spot = {
      x: this.inside(interest.x, radius / this.width),
      y: this.inside(interest.y, radius / this.height),
    }
    return Math.hypot((spot.x - this.to.x) * this.width, (spot.y - this.to.y) * this.height) / this.size < shortest ? undefined : spot
  }

  /** The next spot to look at, see {@link ScanPath}. */
  private pick(radius: number): WorkPoint {
    const {saliency, size} = this
    const reach = Math.max(feel.reach, 0.01)
    const chances = saliency ? new Float64Array(saliency.weights.length) : undefined
    let total = 0
    if (saliency && chances) {
      const {columns, rows, weights} = saliency
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const cell = row * columns + column
          const x = this.inside((column + 0.5) / columns, radius / this.width)
          const y = this.inside((row + 0.5) / rows, radius / this.height)
          const away = Math.hypot((x - this.point.x) * this.width, (y - this.point.y) * this.height) / size
          let memory = 1
          for (const spot of this.visited) {
            const apart = Math.hypot((x - spot.x) * this.width, (y - spot.y) * this.height) / size
            memory *= 1 - spot.weight * Math.exp(-((apart / recall) ** 2))
          }
          const chance = (Math.max(0, weights[cell]) ** feel.focus + plainness) * Math.exp(-0.5 * (away / reach) ** 2) * smoothstep(shortest * 0.5, shortest, away) * memory
          chances[cell] = chance
          total += chance
        }
      }
    }
    if (!saliency || !chances || !(total > 0)) {
      // It looks about at random meanwhile, rolling again a few times where that lies so close by that it would rather skip the glance, like where its spot keeps to a corner it rolled past.
      const nearby = () => ({
        x: this.inside(this.point.x + (this.random() - 0.5) * reach * size / this.width * 2, radius / this.width),
        y: this.inside(this.point.y + (this.random() - 0.5) * reach * size / this.height * 2, radius / this.height),
      })
      let spot = nearby()
      for (let tries = 1; tries < 8 && Math.hypot((spot.x - this.point.x) * this.width, (spot.y - this.point.y) * this.height) / size < shortest; tries++) {
        spot = nearby()
      }
      return spot
    }
    let roll = this.random() * total
    let chosen = chances.length - 1
    for (const [cell, chance] of chances.entries()) {
      roll -= chance
      if (roll <= 0) {
        chosen = cell
        break
      }
    }
    const column = chosen % saliency.columns
    const row = Math.floor(chosen / saliency.columns)
    return {
      x: this.inside((column + this.random()) / saliency.columns, radius / this.width),
      y: this.inside((row + this.random()) / saliency.rows, radius / this.height),
    }
  }

  private remember(spot: WorkPoint) {
    for (const visited of this.visited) {
      visited.weight *= forgetting
    }
    this.visited.push({
      x: spot.x,
      y: spot.y,
      weight: 1,
    })
    if (this.visited.length > remembered) {
      this.visited.shift()
    }
  }

  /** How long the eye rests on its next spot: about `feel.dwell`, seldom much shorter, now and then far longer, as an eye’s rests are spread. */
  private rollDwell() {
    const gaussian = Math.sqrt(-2 * Math.log(Math.max(1e-9, this.random()))) * Math.cos(2 * Math.PI * this.random())
    return clamp(feel.dwell * Math.exp(dwellSpread * gaussian), feel.dwell * 0.3, feel.dwell * 4)
  }
}
