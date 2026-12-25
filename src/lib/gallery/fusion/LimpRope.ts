import {clamp} from 'math'

/** meters per second squared */
const gravity = 9.81
/** how strongly the air slows it, a second: slack, it weighs next to nothing, so it trails well behind what drags it along */
const drag = 2.4
/** how hard it resists being bent, and how fast its own friction calms it, a second */
const stiffness = 160
const friction = 7
/** how fast it is drawn into the plane its first points are kept in, a second */
const flatness = 45
/** rounds of the solver that keep every piece at its length; they meet it to a hair’s breadth */
const rounds = 4

/** what the rope can’t get past: the lowest and the highest it can hang and a wall, as a plane whose normal points into the room */
export type Bounds = {
  ceiling: number
  floor: number
  wall: readonly [x: number, y: number, z: number, constant: number]
}

/**
 * A rope without any stretch, held by its first points: a chain of points at even distances that falls, swings and trails through the air. Every step solves the lengths of all its pieces at once, as a rope dragged along at tens of meters a second needs, so it neither stretches nor gains energy, and calms down.
 */
export default class LimpRope {
  /** the plane through its first point, by its normal, that its first `count` points are drawn into, as by a flat box they lie in */
  readonly flat = {
    count: 0,
    normal: [0, 0, 1],
  }
  /** every point, one after another, as x, y and z */
  readonly points: Float64Array
  /** the speed of every point, in meters per second */
  readonly speeds: Float64Array
  private readonly before: Float64Array
  private readonly diagonals: Float64Array
  private readonly pieces: Float64Array
  private readonly pull: Float64Array
  private readonly upper: Float64Array

  constructor(readonly count: number, private readonly bounds: Bounds) {
    this.points = new Float64Array(count * 3)
    this.speeds = new Float64Array(count * 3)
    this.before = new Float64Array(count * 3)
    this.pieces = new Float64Array(count * 3)
    this.diagonals = new Float64Array(count)
    this.pull = new Float64Array(count)
    this.upper = new Float64Array(count)
  }

  /** Moves it on by `seconds`, every piece `piece` meters long, its first `held` points already moved to where they are held by then, whose `speeds` tell from where. The draft stirs it, in meters per second. */
  step(seconds: number, piece: number, held: number, draftX: number, draftZ: number) {
    const {before, bounds: {ceiling, floor, wall: [wallX, wallY, wallZ, constant]}, count, flat, points, speeds} = this
    const slowed = 1 / (1 + drag * seconds)
    const calming = Math.min(0.5, friction * seconds)
    before.set(points)
    for (let i = 0; i < held; i++) {
      for (let axis = 0; axis < 3; axis++) {
        before[i * 3 + axis] -= speeds[i * 3 + axis] * seconds
      }
    }
    for (let i = held; i < count; i++) {
      const at = i * 3
      const loose = i / count
      for (let axis = 0; axis < 3; axis++) {
        let force = axis === 1 ? -gravity : drag * loose * (axis === 0 ? draftX : draftZ)
        let speed = speeds[at + axis]
        if (i > 0 && i < count - 1) {
          force += stiffness * ((before[at + axis - 3] + before[at + axis + 3]) / 2 - before[at + axis])
          speed += calming * ((speeds[at + axis - 3] + speeds[at + axis + 3]) / 2 - speed)
        }
        speeds[at + axis] = (speed + force * seconds) * slowed
        points[at + axis] = before[at + axis] + speeds[at + axis] * seconds
      }
      if (i < flat.count) {
        // As a spring without any swing.
        const [nx, ny, nz] = flat.normal
        const deep = (before[at] - before[0]) * nx + (before[at + 1] - before[1]) * ny + (before[at + 2] - before[2]) * nz
        const away = (speeds[at] - speeds[0]) * nx + (speeds[at + 1] - speeds[1]) * ny + (speeds[at + 2] - speeds[2]) * nz
        const turned = (away - flatness ** 2 * deep * seconds) / (1 + flatness * seconds) ** 2 - away
        for (let axis = 0; axis < 3; axis++) {
          speeds[at + axis] += turned * flat.normal[axis]
          points[at + axis] += turned * flat.normal[axis] * seconds
        }
      }
      points[at + 1] = clamp(points[at + 1], floor, ceiling)
      const depth = points[at] * wallX + points[at + 1] * wallY + points[at + 2] * wallZ + constant
      if (!(depth < 0)) {
        continue
      }
      points[at] -= wallX * depth
      points[at + 1] -= wallY * depth
      points[at + 2] -= wallZ * depth
    }
    for (let round = 0; round < rounds; round++) {
      this.keepLength(piece, held)
    }
    for (let at = held * 3; at < count * 3; at++) {
      speeds[at] = (points[at] - before[at]) / seconds
    }
  }

  /** Pulls the points of every piece together or apart along itself, all at once: a tridiagonal system, solved from the held end to the loose one and back. */
  private keepLength(piece: number, held: number) {
    const {count, pieces, points, pull, upper} = this
    const first = Math.max(1, held)
    pull[first - 1] = 0
    upper[first - 1] = 0
    for (let i = first; i < count; i++) {
      const at = i * 3
      const [x, y, z] = [points[at] - points[at - 3], points[at + 1] - points[at - 2], points[at + 2] - points[at - 1]]
      const long = Math.max(1e-9, Math.hypot(x, y, z))
      pieces[at] = x / long
      pieces[at + 1] = y / long
      pieces[at + 2] = z / long
      const bent = i > first ? pieces[at] * pieces[at - 3] + pieces[at + 1] * pieces[at - 2] + pieces[at + 2] * pieces[at - 1] : 0
      // Both of its ends give way, but for one that is held.
      const giving = i > held ? 2 : 1
      // Every row is the next one’s mirror image, so its upper part is filled in as that comes.
      if (i > first) {
        upper[i - 1] = -bent / this.diagonals[i - 1]
      }
      this.diagonals[i] = i > first ? giving + bent * upper[i - 1] : giving
      pull[i] = (long - piece + (i > first ? bent * pull[i - 1] : 0)) / this.diagonals[i]
    }
    for (let i = count - 2; i >= first; i--) {
      pull[i] -= upper[i] * pull[i + 1]
    }
    for (let i = held; i < count; i++) {
      const at = i * 3
      const own = i >= first ? pull[i] : 0
      const next = i < count - 1 ? pull[i + 1] : 0
      for (let axis = at; axis < at + 3; axis++) {
        points[axis] += (next ? next * pieces[axis + 3] : 0) - (own ? own * pieces[axis] : 0)
      }
    }
  }
}
