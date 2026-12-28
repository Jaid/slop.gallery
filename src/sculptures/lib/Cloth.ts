import type {Vector3} from 'three/webgpu'

import {v} from './sections.ts'

/** Moves a place out of whatever is in the way of the cloth, by its offset in the coordinates. Tells whether it touched anything. */
export type Obstacle = (places: Float64Array, offset: number) => boolean

type Link = {
  a: number
  b: number
  /** how much of a deviation remains after a sweep, from 0 for one that holds to 1 for one that doesn’t */
  give: number
  rest: number
}

/**
 * A cloth of points that hold on to each other and fall until they rest on something. It takes nothing but sums, products and roots, so it falls the same everywhere.
 */
export default class Cloth {
  private readonly before: Float64Array
  private readonly links: Array<Link> = []
  private readonly places: Float64Array

  /** `isHeld` tells which points stay where they are. */
  constructor(points: ReadonlyArray<Vector3>, private readonly isHeld: (index: number) => boolean) {
    this.places = new Float64Array(points.length * 3)
    for (const [i, point] of points.entries()) {
      point.toArray(this.places, i * 3)
    }
    this.before = new Float64Array(this.places)
  }

  /** where a point has come to rest */
  at(index: number) {
    return v(this.places[index * 3], this.places[index * 3 + 1], this.places[index * 3 + 2])
  }

  /** Lets it fall for a number of steps, 60 to a second. `grip` is how much of its motion along an obstacle that takes. */
  fall(steps: number, obstacle: Obstacle, {drag = 0.03, grip = 0.6, sweeps = 12} = {}) {
    const {before, places} = this
    const count = places.length / 3
    const loose = Uint8Array.from({length: count}, (_, i) => (this.isHeld(i) ? 0 : 1))
    const gravity = -9.81 / 3600
    const links = this.links.filter(({a, b}) => loose[a] || loose[b])
    const ends = Uint32Array.from(links.flatMap(({a, b}) => [a, b]))
    const rests = Float64Array.from(links, ({rest}) => rest)
    const holds = Float64Array.from(links, ({a, b, give}) => (1 - give) / (loose[a] + loose[b]))
    for (let step = 0; step < steps; step++) {
      for (let i = 0; i < count; i++) {
        if (!loose[i]) {
          continue
        }
        for (let axis = 0; axis < 3; axis++) {
          const k = i * 3 + axis
          const now = places[k]
          places[k] += (now - before[k]) * (1 - drag) + (axis === 1 ? gravity : 0)
          before[k] = now
        }
      }
      for (let sweep = 0; sweep < sweeps; sweep++) {
        this.pull(loose, ends, rests, holds)
      }
      for (let i = 0; i < count; i++) {
        if (!loose[i] || !obstacle(places, i * 3)) {
          continue
        }
        for (let k = i * 3; k < i * 3 + 3; k++) {
          before[k] += (places[k] - before[k]) * grip
        }
      }
    }
  }

  /** Ties two points together at the distance they are from each other now, times `scale`. */
  tie(a: number, b: number, give = 0, scale = 1) {
    this.links.push({
      a,
      b,
      give,
      rest: this.at(a).distanceTo(this.at(b)) * scale,
    })
  }

  /** Brings all links back to their length, one after the other. */
  private pull(loose: Uint8Array, ends: Uint32Array, rests: Float64Array, holds: Float64Array) {
    const {places} = this
    for (const [link, rest] of rests.entries()) {
      const a = ends[link * 2]
      const b = ends[link * 2 + 1]
      const i = a * 3
      const k = b * 3
      const x = places[k] - places[i]
      const y = places[k + 1] - places[i + 1]
      const z = places[k + 2] - places[i + 2]
      // eslint-disable-next-line unicorn/prefer-modern-math-apis -- Engines may round `Math.hypot` differently, and the cloth would fall differently in the build than in the browser.
      const length = Math.sqrt(x * x + y * y + z * z)
      if (length < 1e-9) {
        continue
      }
      const share = (length - rest) / length * holds[link]
      if (loose[a]) {
        places[i] += x * share
        places[i + 1] += y * share
        places[i + 2] += z * share
      }
      if (!loose[b]) {
        continue
      }
      places[k] -= x * share
      places[k + 1] -= y * share
      places[k + 2] -= z * share
    }
  }
}
