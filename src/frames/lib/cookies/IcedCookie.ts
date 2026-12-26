import type {PlanePoint} from '../ornaments.ts'
import type {Outline} from './cutters.ts'

import {clamp, lerp, smoothstep} from 'math'
import {colorspace} from 'math/color'
import {easing} from 'math/time'

import scatter from '../scatter.ts'
import {simplified} from './cutters.ts'
import {cookieSpan, cookieTexels} from './sheetLayout.ts'

const texel = cookieSpan / cookieTexels
const texels = cookieTexels ** 2
/** where the middle of a row or column of texels lies */
const middle = (i: number) => (i + 0.5) * texel - cookieSpan / 2
const column = (x: number) => (x + cookieSpan / 2) / texel - 0.5
/** a soft hump of 1 at 0, nothing beyond ±1 */
const hump = (t: number) => {
  const rest = 1 - t * t
  return rest > 0 ? rest * rest : 0
}
/** how a soft edge rises: straight up at first, then round into the flat */
const lipped = (t: number) => easing.circOut(Math.min(1, t))
/** the red, green and blue of a color in linear light, worked out here to spare the worker the whole of three */
const lightOf = (color: number) => [16, 8, 0].map(shift => colorspace.srgbToLinear((color >> shift & 255) / 255))
/** the texels from `from` to `to`, whole and on the cookie */
const within = (from: number, to: number) => [Math.max(0, Math.ceil(column(from))), Math.min(cookieTexels - 1, Math.floor(column(to)))] as const

export type PourOptions = {
  /** the part of the cookie it goes on, all of it by default */
  area?: Outline
  /** how much dough stays bare round the rim */
  margin?: number
  /** how unsteady that margin is */
  ragged?: number
  thick?: number
}
export type SpreadOptions = PourOptions & {
  /** which way the knife went, in radians */
  heading?: number
  /** how many swipes of the knife it took */
  swipes?: number
}
export type PipeOptions = {
  /** how much the bag drips where it starts and stops */
  blobs?: number
  /** how far the line stands out of what it lies on, from 0, sunk into wet icing, to 1 */
  proud?: number
  /** how much the hand trembles */
  shaky?: number
}
/** how many texels lie between two points of the grid broad fields are worked out on */
const mesh = 6
/** A field without fine detail at every texel, worked out on a grid {@link mesh} times as coarse and read smoothly between. */
function broad(at: (x: number, y: number) => number) {
  const coarse = cookieTexels / mesh + 1
  const step = cookieSpan / (coarse - 1)
  const grid = Float32Array.from({length: coarse ** 2}, (_, i) => at(i % coarse * step - cookieSpan / 2, Math.floor(i / coarse) * step - cookieSpan / 2))
  const field = new Float32Array(texels)
  for (let j = 0; j < cookieTexels; j++) {
    const v = (j + 0.5) / mesh
    const [row, fv] = [Math.floor(v) * coarse, v % 1]
    for (let i = 0; i < cookieTexels; i++) {
      const u = (i + 0.5) / mesh
      const [corner, fu] = [row + Math.floor(u), u % 1]
      field[j * cookieTexels + i] = lerp(lerp(grid[corner], grid[corner + 1], fu), lerp(grid[corner + coarse], grid[corner + coarse + 1], fu), fv)
    }
  }
  return field
}
/** Signed distances to an outline, positive within it, its sharpest corners a little rounded. */
function depthIn(outline: Outline) {
  const corners = Float64Array.from(simplified(outline, 0.004).flat())
  return broad((x, y) => {
    let nearest = Infinity
    let inside = false
    for (let k = 0, last = corners.length - 2; k < corners.length; last = k, k += 2) {
      const ay = corners[last + 1]
      const by = corners[k + 1]
      const ex = corners[k] - corners[last]
      const ey = by - ay
      const px = x - corners[last]
      const py = y - ay
      const t = clamp((px * ex + py * ey) / (ex * ex + ey * ey), 0, 1)
      const dx = px - ex * t
      const dy = py - ey * t
      nearest = Math.min(nearest, dx * dx + dy * dy)
      if (ay > y !== by > y && px < ex * py / ey) {
        inside = !inside
      }
    }
    return Math.sqrt(nearest) * (inside ? 1 : -1)
  })
}
/** The average of a square of texels `reach` to every side of each, of a field that is nought along its edges. */
function blurred(field: Float32Array, reach: number) {
  let from = field
  for (const [stride, step] of [[1, cookieTexels], [cookieTexels, 1]]) {
    const to = new Float32Array(texels)
    for (let line = 0; line < cookieTexels; line++) {
      const start = line * step
      let sum = 0
      for (let i = 0; i < reach; i++) {
        sum += from[start + i * stride]
      }
      for (let i = 0; i < cookieTexels; i++) {
        if (i + reach < cookieTexels) {
          sum += from[start + (i + reach) * stride]
        }
        if (i > reach) {
          sum -= from[start + (i - reach - 1) * stride]
        }
        to[start + i * stride] = sum / (2 * reach + 1)
      }
    }
    from = to
  }
  return from
}

/**
 * A cookie somebody ices by hand, one thing after another as in a kitchen: icing spread with a knife or poured, lines and dots out of a bag, sprinkles and sugar thrown on. Nothing comes out even: the icing misses the rim or runs over it, the knife leaves ridges and thin spots, the hand trembles, and the bag drips where it stops. The same cookie always comes out the same.
 *
 * All sizes are shares of the cookie’s length, heights too.
 */
export default class IcedCookie {
  /** how much icing hides the dough, 0 to 1 */
  readonly cover = new Float32Array(texels)
  /** how high the icing stands over the dough */
  readonly height = new Float32Array(texels)
  /** how much sugar sticks to it, 0 to 1 */
  readonly sugared = new Float32Array(texels)
  /** its color in linear light, three numbers each */
  readonly tone = new Float32Array(texels * 3)
  readonly #depth: Float32Array
  /** what is being laid down right now, before it blends into what was there: how much of every texel it covers, how high it reaches, and the first and last column and row it touches */
  readonly #fresh = {
    box: [Infinity, -Infinity, Infinity, -Infinity],
    mask: new Float32Array(texels),
    top: new Float32Array(texels),
  }
  #rolls = 0

  constructor(private readonly outline: Outline, private readonly seed: number) {
    this.#depth = depthIn(outline)
  }

  /** Dots of icing, each with the little peak the bag pulls up as it leaves. */
  dots(color: number, spots: Outline, radius: number, {proud = 1}: Pick<PipeOptions, 'proud'> = {}) {
    for (const [x, y] of spots) {
      const r = radius * (0.82 + 0.36 * this.#roll())
      const [cx, cy] = [x + (this.#roll() - 0.5) * radius * 0.7, y + (this.#roll() - 0.5) * radius * 0.7]
      const [a, b, tip, lean] = [this.#roll(), this.#roll(), this.#roll() * Math.PI * 2, 0.1 + 0.4 * this.#roll()]
      const [px, py] = [Math.cos(tip) * lean * r, Math.sin(tip) * lean * r]
      const {mask: covered, top} = this.#fresh
      const base = this.#under(cx, cy)
      this.#each(cx, cy, r * 1.3, (at, dx, dy) => {
        const angle = Math.atan2(dy, dx)
        const reach = r * (1 + 0.1 * Math.sin(2 * angle + a * 6.3) + 0.07 * Math.sin(3 * angle + b * 6.3))
        const away = Math.hypot(dx, dy)
        const mask = clamp((reach - away) / texel + 0.5, 0, 1)
        if (!mask) {
          return
        }
        const peak = clamp(1 - Math.hypot(dx - px, dy - py) / (r * 0.55), 0, 1) ** 2 * 0.42
        covered[at] = mask
        top[at] = base + r * proud * (0.22 + 0.5 * Math.sqrt(Math.max(0, 1 - (away / reach) ** 2)) + peak)
      })
      this.#lay(color)
    }
    return this
  }

  /** Tiny sugar pearls, `count` of them, wherever there is icing. */
  pearls(colors: ReadonlyArray<number>, count: number, area?: Outline) {
    for (const [x, y] of this.#thrown(count, area)) {
      this.#ball(x, y, 0.0085, this.#under(x, y) - 0.002)
      this.#lay(colors[Math.floor(this.#roll() * colors.length)])
    }
    return this
  }

  /** A line of icing out of a bag, `radius` thick to either side. */
  pipe(color: number, path: Outline, radius: number, {blobs = 1, proud = 1, shaky = 1}: PipeOptions = {}) {
    const [a, b, c, d] = [this.#roll(), this.#roll(), this.#roll(), this.#roll()].map(value => value * Math.PI * 2)
    const lengths = path.slice(1).map(([x, y], i) => Math.hypot(x - path[i][0], y - path[i][1]))
    const total = lengths.reduce((sum, length) => sum + length, 0)
    let run = 0
    for (const [i, length] of lengths.entries()) {
      const [[ax, ay], [bx, by]] = [path[i], path[i + 1]]
      const steps = Math.max(1, Math.ceil(length / (radius * 0.3)))
      for (let step = i ? 1 : 0; step <= steps; step++) {
        const t = step / steps
        const s = run + length * t
        // A slow drift of the hand, a quick tremble, and a pressure on the bag that comes and goes.
        const drift = shaky * (0.0075 * Math.sin(s * 11 + a) + 0.0035 * Math.sin(s * 37 + b))
        const press = 1 + 0.13 * shaky * Math.sin(s * 19 + c) + 0.09 * shaky * Math.sin(s * 53 + d)
        const drip = 1 + blobs * (0.45 * Math.exp(-((s / (radius * 1.6)) ** 2)) + 0.3 * Math.exp(-(((total - s) / (radius * 1.4)) ** 2)))
        const x = lerp(ax, bx, t) - (by - ay) / (length || 1) * drift
        const y = lerp(ay, by, t) + (bx - ax) / (length || 1) * drift
        const r = radius * press * drip
        this.#ball(x, y, r, this.#under(x, y) + r * (0.35 * proud - 0.95 * (1 - proud)))
      }
      run += length
    }
    this.#lay(color)
    return this
  }

  /** Icing thin enough to run: poured into a border piped ahead of it, so it settles glassy and level, a little higher along that border. */
  pour(color: number, {area, margin = 0.05, ragged = 0.016, thick = 0.019}: PourOptions = {}) {
    const depth = this.#bed(margin, ragged, area)
    const [a, b] = [this.#roll() * 50, this.#roll() * 50]
    const swell = broad((x, y) => this.#mottle(x * 4 + a, y * 4 + b))
    return this.#cast(color, depth, 0.03, at => thick * (0.94 + 0.22 * Math.exp(-(((depth[at] - 0.032) / 0.017) ** 2)) + 0.1 * swell[at]), 0)
  }

  /** How closed in every point is by what stands higher round it, 0 to 1. */
  shelter() {
    const [near, far] = [blurred(this.height, 2), blurred(this.height, 6)]
    const shelter = new Float32Array(texels)
    for (let at = 0; at < texels; at++) {
      const height = this.height[at]
      shelter[at] = Math.min(1, Math.max(near[at] - height, 0) * 95 + Math.max(far[at] - height, 0) * 42)
    }
    return shelter
  }

  /** Stiff icing spread with a knife, swipe over swipe, thin in one place and heaped up in the next. */
  spread(color: number, {area, heading = this.#roll() * 3, margin = 0.04, ragged = 0.022, swipes = 13, thick = 0.021}: SpreadOptions = {}) {
    const depth = this.#bed(margin, ragged, area)
    const load = new Float32Array(texels)
    load.fill(0.8)
    for (let swipe = 0; swipe < swipes; swipe++) {
      const [cx, cy] = [(this.#roll() - 0.5) * 0.95, (this.#roll() - 0.5) * 0.95]
      const angle = heading + (this.#roll() - 0.5) * 1.1
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
      const [long, wide, bend] = [0.17 + 0.24 * this.#roll(), 0.075 + 0.08 * this.#roll(), (this.#roll() - 0.5) * 1.1]
      const [body, tilt, phase] = [0.55 + 0.4 * this.#roll(), (this.#roll() - 0.5) * 0.6, this.#roll() * Math.PI * 2]
      const aside = wide * (1 + Math.abs(bend))
      const [across, up] = [Math.abs(cos) * long + Math.abs(sin) * aside, Math.abs(sin) * long + Math.abs(cos) * aside]
      const [left, right] = within(cx - across, cx + across)
      const [low, high] = within(cy - up, cy + up)
      for (let j = low; j <= high; j++) {
        const dy = middle(j) - cy
        for (let i = left; i <= right; i++) {
          const at = j * cookieTexels + i
          if (depth[at] <= -texel) {
            continue
          }
          const dx = middle(i) - cx
          const u = (dx * cos + dy * sin) / long
          const uu = u * u
          const v = (dy * cos - dx * sin) / wide - bend * (1 - uu)
          const inside = 1 - uu * uu - v * v
          if (inside <= 0) {
            continue
          }
          // The blade pushes a ridge up along either side and drags fine lines behind it, and drops what is left where it lifts.
          const ridge = 0.42 * hump((v - 0.8) / 0.3) + 0.2 * hump((v + 0.82) / 0.25)
          const lines = 0.05 * Math.sin(v * 9 + phase + u * 1.5) + 0.02 * Math.sin(v * 23 - phase + u * 3)
          const heap = 0.5 * hump((u - 0.84) / 0.25)
          load[at] += (body + tilt * v + ridge + lines + heap - load[at]) * smoothstep(0, 0.42, inside)
        }
      }
    }
    return this.#cast(color, depth, 0.026, at => thick * load[at], 0.55)
  }

  /** Sprinkles, `count` little rods fallen every which way wherever there is icing. */
  sprinkle(colors: ReadonlyArray<number>, count: number, area?: Outline) {
    for (const [x, y] of this.#thrown(count, area)) {
      const angle = this.#roll() * Math.PI
      const half = 0.019 + 0.008 * this.#roll()
      const [dx, dy] = [Math.cos(angle) * half, Math.sin(angle) * half]
      const base = this.#under(x, y)
      for (let step = 0; step <= 10; step++) {
        const t = step / 5 - 1
        this.#ball(x + dx * t, y + dy * t, 0.0102, base)
      }
      this.#lay(colors[Math.floor(this.#roll() * colors.length)])
    }
    return this
  }

  /** Coarse sugar thrown over the icing while it is wet, sticking to all of it or only to an area. */
  sugar(amount = 1, area?: Outline) {
    const depth = area && depthIn(area)
    for (let at = 0; at < texels; at++) {
      if (!depth || depth[at] > 0) {
        this.sugared[at] = Math.max(this.sugared[at], amount * smoothstep(0.5, 1, this.cover[at]))
      }
    }
    return this
  }

  #at(x: number, y: number) {
    return clamp(Math.round(column(y)), 0, cookieTexels - 1) * cookieTexels + clamp(Math.round(column(x)), 0, cookieTexels - 1)
  }

  /** Lays down a ball, one of many a line is strung from. */
  #ball(x: number, y: number, radius: number, base: number) {
    const {mask, top} = this.#fresh
    this.#each(x, y, radius + texel, (at, dx, dy) => {
      const away = Math.hypot(dx, dy)
      const covered = clamp((radius - away) / texel + 0.5, 0, 1)
      if (covered) {
        mask[at] = Math.max(mask[at], covered)
        top[at] = Math.max(top[at], base + radius * 0.95 * Math.sqrt(Math.max(0, 1 - (away / radius) ** 2)))
      }
    })
  }

  /** How deep every texel lies in what icing will cover, whose edge wanders. */
  #bed(margin: number, ragged: number, area?: Outline) {
    const [a, b] = [this.#roll() * 50, this.#roll() * 50]
    const part = area && depthIn(area)
    // Nobody hits the middle: there is more of it to one side.
    const [aside, up] = [Math.cos(a), Math.sin(a)].map(value => value * ragged * 1.7)
    // Here and there it didn’t quite reach the rim, or ran over it.
    const slips = area ? [] : Array.from({length: 6}, () => {
      const [x, y] = this.outline[Math.floor(this.#roll() * this.outline.length)]
      const [reach, slip] = [0.07 + 0.08 * this.#roll(), this.#roll()]
      return [x, y, reach, ragged * (slip < 0.45 ? -2.2 - 2 * slip : 3.4 * slip)] as const
    })
    const slipped = (x: number, y: number) => slips.reduce((sum, [sx, sy, reach, slip]) => sum + slip * hump(Math.hypot(x - sx, y - sy) / reach), 0)
    const stray = broad((x, y) => slipped(x, y) + x * aside + y * up + ragged * (this.#mottle(x * 5 + a, y * 5 + b) + 0.55 * this.#mottle(x * 13 + b, y * 13 + a)))
    return this.#depth.map((depth, at) => Math.min(depth - margin, part ? part[at] : 1) + stray[at])
  }

  /** Lets icing settle on its bed, its rim round over `lip`, `at` a height of its own everywhere; `thin` tells below which share of its usual height the dough begins to show through. */
  #cast(color: number, depth: Float32Array, lip: number, thickness: (at: number) => number, thin: number) {
    const usual = 0.02
    const {mask, top} = this.#fresh
    for (let at = 0; at < texels; at++) {
      if (depth[at] <= -texel) {
        continue
      }
      const height = thickness(at)
      mask[at] = clamp(depth[at] / texel + 0.5, 0, 1) * (thin ? smoothstep(0.1, 1, height / (usual * thin)) : 1)
      // What lies below shows a little through what goes on top of it.
      top[at] = height * lipped(Math.max(0, depth[at]) / lip) + this.height[at] * 0.35
    }
    this.#fresh.box = [0, cookieTexels - 1, 0, cookieTexels - 1]
    this.#lay(color, false)
    return this
  }

  /** Every texel within `reach` of a point, with where it lies from it. */
  #each(x: number, y: number, reach: number, visit: (at: number, dx: number, dy: number) => void) {
    const [left, right] = within(x - reach, x + reach)
    const [low, high] = within(y - reach, y + reach)
    const {box} = this.#fresh
    this.#fresh.box = [Math.min(box[0], left), Math.max(box[1], right), Math.min(box[2], low), Math.max(box[3], high)]
    for (let j = low; j <= high; j++) {
      for (let i = left; i <= right; i++) {
        visit(j * cookieTexels + i, middle(i) - x, middle(j) - y)
      }
    }
  }

  /** Blends what was just laid down into the cookie. `above` keeps whatever stands higher than it. */
  #lay(color: number, above = true) {
    const {box: [left, right, low, high], mask, top} = this.#fresh
    const tint = lightOf(color)
    const {cover, height, sugared, tone} = this
    for (let j = low; j <= high; j++) {
      for (let at = j * cookieTexels + left; at <= j * cookieTexels + right; at++) {
        const share = mask[at]
        if (!share) {
          continue
        }
        height[at] += ((above ? Math.max(height[at], top[at]) : top[at]) - height[at]) * share
        // Icing over icing blends, icing over dough only covers more of it.
        const covered = share + cover[at] * (1 - share)
        for (let i = 0; i < 3; i++) {
          tone[at * 3 + i] += (tint[i] - tone[at * 3 + i]) * share / covered
        }
        cover[at] = covered
        sugared[at] *= 1 - share
        mask[at] = 0
        top[at] = 0
      }
    }
    this.#fresh.box = [Infinity, -Infinity, Infinity, -Infinity]
  }

  /** a smooth random field, about −1 to 1, its features about one unit of its coordinates large */
  #mottle(x: number, y: number) {
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [u, v] = [smoothstep(0, 1, x - i), smoothstep(0, 1, y - j)]
    const at = (dx: number, dy: number) => scatter(i + dx + (j + dy) * 57, this.seed)
    return lerp(lerp(at(0, 0), at(1, 0), u), lerp(at(0, 1), at(1, 1), u), v) * 2 - 1
  }

  #roll() {
    return scatter(this.#rolls++, this.seed + 0.5)
  }

  /** `count` random places on the icing. */
  #thrown(count: number, area?: Outline) {
    const depth = area && depthIn(area)
    const places: Array<PlanePoint> = []
    for (let i = 0; i < count * 12 && places.length < count; i++) {
      const [x, y] = [this.#roll() - 0.5, this.#roll() - 0.5].map(value => value * 1.06)
      const at = this.#at(x, y)
      if (this.cover[at] > 0.9 && (!depth || depth[at] > 0)) {
        places.push([x, y])
      }
    }
    return places
  }

  /** How high the icing stands where something is about to go on it. */
  #under(x: number, y: number) {
    return this.height[this.#at(x, y)]
  }
}
