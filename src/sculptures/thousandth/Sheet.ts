import type {Section} from '../lib/sections.ts'
import type {Vector3} from 'three/webgpu'

import {lerp, smoothstep} from 'math'

import randomOf from '#src/lib/randomOf.ts'

import CarvedSegment from '../lib/CarvedSegment.ts'
import Cloth from '../lib/Cloth.ts'
import Path from '../lib/Path.ts'
import {between, middle, samples, v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'
import {byBed, climb, inBed, mattress, rug, vector} from './places.ts'

const {abs, atan2, cos, floor, max, min, PI, sign, sin, sqrt} = Math
/** how many folds the column has, each of which splits into two pleats further up */
const folds = 14
export const pleats = 2 * folds
const perFold = 8
const columns = folds * perFold
/** Down the pulled up part of the sheet and out onto the mattress: the share of the climb and its mean radius. */
const column = [[0.93, 0.14], [0.79, 0.191], [0.68, 0.197], [0.6, 0.187], [0.54, 0.179], [0.492, 0.172], [0.452, 0.168], [0.416, 0.165], [0.383, 0.164], [0.352, 0.166], [0.323, 0.169], [0.296, 0.175], [0.271, 0.184], [0.247, 0.195], [0.224, 0.209], [0.2, 0.228], [0.177, 0.251], [0.155, 0.277], [0.134, 0.306], [0.114, 0.338], [0.095, 0.372]] as const
const held = column.length
/** the rows from there to the hem: some up to the edge of the bed, some around it and the rest hanging */
const loose = {
  hanging: 9,
  lying: 4,
  turning: 4,
} as const
const looseCount = loose.lying + loose.turning + loose.hanging
const rowCount = held + looseCount
/** the first loose row that has an underside of its own. Nobody can look between the cloth and the side of the bed. */
const lining = loose.lying + loose.turning + 2
/** Around the edge of the bed: where it starts to bend, how tightly it does and how far the cloth leans away from the bed below. */
const edge = {
  bend: 0.07,
  from: mattress.breadth - 0.05,
  lean: 0.07,
} as const
const arc = edge.bend * PI / 2
/** Once around the hem from the middle of the near side, in stations: where it is if the sheet lay flat. Most of them go where it hangs, and they follow its borders closely around the edge of the bed. */
const hem = [
  [0, 0.24, 1.34],
  [17, 0.77, 1.335],
  [18.5, 0.875, 1.32],
  [19.5, 0.925, 1.27],
  [20.5, 0.947, 1.17],
  [21.5, 0.955, 1.03],
  [22.5, 0.955, 0.87],
  [23.5, 0.95, 0.73],
  [24.5, 0.94, 0.61],
  [25.5, 0.935, 0.53],
  [26.5, 0.93, 0.47],
  [27.5, 0.93, 0.41],
  [29.5, 0.94, 0.25],
  [32, 0.955, 0],
  [34.5, 0.94, -0.25],
  [36.5, 0.93, -0.41],
  [37.5, 0.93, -0.47],
  [38.5, 0.935, -0.53],
  [39.5, 0.94, -0.61],
  [40.5, 0.945, -0.72],
  [41.5, 0.95, -0.86],
  [42.5, 0.95, -1],
  [43.5, 0.935, -1.13],
  [44.5, 0.89, -1.2],
  [46, 0.8, -1.225],
  [70, -0.124, -1.225],
  [71.5, -0.186, -1.2],
  [72.5, -0.208, -1.12],
  [73.5, -0.214, -0.99],
  [74.5, -0.217, -0.85],
  [75.5, -0.214, -0.72],
  [76.5, -0.211, -0.61],
  [77.5, -0.208, -0.53],
  [78.5, -0.205, -0.47],
  [79.5, -0.205, -0.41],
  [82, -0.217, -0.25],
  [84.5, -0.236, 0],
  [87, -0.229, 0.25],
  [89, -0.217, 0.41],
  [90, -0.217, 0.47],
  [91, -0.22, 0.53],
  [92, -0.223, 0.61],
  [93, -0.229, 0.73],
  [94, -0.232, 0.87],
  [95, -0.232, 1.02],
  [96, -0.232, 1.15],
  [97, -0.22, 1.26],
  [98, -0.192, 1.32],
  [99.5, -0.143, 1.34],
  [112, 0.24, 1.34],
] as const
/** how high the underside of the sheet may be where it lies on the bed, sunk into that so nothing is drawn between them */
const sunk = mattress.top - 0.03
/** how far to the side a place has to be at most to lie well within the bed */
const inside = mattress.breadth - 0.07
const tuck = ({x, y, z}: Vector3) => v(x, abs(z) < edge.from + 0.02 ? min(y, sunk) : y, z)
/** Half as thick as the cloth is, by its row. As long as it has no underside, it is hardly thicker than the line it fell in, or tight folds would cut into themselves. */
const thickness = (row: number) => lerp(0.0015, 0.0048, smoothstep(held + loose.lying + loose.turning, held + lining, row))
/** Where the crease of a pleat is, by the share of its width. A broad flat strip leads up to it, from which the paper goes back under the next one. */
const crease = 0.75
/** a smooth line through a random number from -1 to 1 for every fold, so nothing jumps from one to the next */
const wander = (place: number, salt: number) => {
  const from = floor(place - 0.5)
  const [a, b] = [from, from + 1].map(index => 2 * randomOf((index + folds) % folds, salt) - 1)
  return lerp(a, b, smoothstep(0, 1, place - 0.5 - from))
}
/** leans a fold to one side, each a little differently */
const swing = (u: number, index: number) => u ** (0.75 + 0.6 * randomOf(index, 34))
/** the smooth curve through four neighbors */
const pass = (a: number, b: number, c: number, d: number, t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
const through = ([a, b, c, d]: Section, t: number) => v(pass(a.x, b.x, c.x, d.x, t), pass(a.y, b.y, c.y, d.y, t), pass(a.z, b.z, c.z, d.z, t))
const hemAt = (station: number) => {
  const at = (station % columns + columns) % columns
  const [x, z] = interpolate(hem, at)
  // The lines of the folds crowd here and spread there, but not at the borders.
  const free = abs(z) > 1.19 ? smoothstep(-0.18, 0, x) * smoothstep(0.85, 0.6, x) : 0
  const wave = 0.035 * sin(at * 0.52 + 1)
  // Its sides aren’t cut with a ruler either.
  const side = (1 - free) * 0.022 * sin(6.5 * abs(z) + x) * smoothstep(0.5, 0.75, abs(z))
  const lying = x < 0 ? 0.03 * sin(8 * z + 1) * smoothstep(0.45, 0.3, abs(z)) : 0
  return v(x + 0.02 * free * sin(at * 0.62 + 1) + side + lying, 0, z + (abs(z) > 1 ? wave : 0))
}
/** Where a place of the flat sheet comes to lie, by its distance from the middle line of the bed: on the mattress, around its edge, down beside it or out on the floor. `out` points out of the sheet there, and `fallen` tells how far down it is. */
const drop = (distance: number) => {
  const top = mattress.top + 0.014
  const over = distance - edge.from
  if (over <= 0) {
    return {
      fallen: 0,
      out: v(0, 1, 0),
      spot: v(0, top, distance),
    }
  }
  if (over < arc) {
    const turn = over / edge.bend
    const fallen = edge.bend * (1 - cos(turn))
    return {
      fallen,
      out: v(0, cos(turn), sin(turn)),
      spot: v(0, top - fallen, edge.from + edge.bend * sin(turn)),
    }
  }
  const below = over - arc
  const height = top - edge.bend
  const curb = 0.2
  const straight = height - curb
  const out = edge.from + edge.bend
  const lean = (at: number) => edge.lean * smoothstep(0, height, at) ** 1.5
  if (below < straight) {
    return {
      fallen: edge.bend + below,
      out: v(0, 0.1, 0.995),
      spot: v(0, height - below, out + lean(below)),
    }
  }
  const turn = min(PI / 2, (below - straight) / curb)
  const rest = max(0, below - straight - arc * curb / edge.bend)
  return {
    fallen: edge.bend + straight + curb * sin(turn) + 0.3 * rest,
    out: v(0, max(0.1, sin(turn)), cos(turn)),
    spot: v(0, curb * (1 - sin(turn)) + 0.006, out + lean(straight) + curb * (1 - cos(turn)) + rest),
  }
}
/** the number of a point of the cloth, by row and station */
const numberOf = (row: number, k: number) => row * columns + k % columns
/** turns a place in the bed’s own frame into one of the sculpture */
const inWorld = ({x, y, z}: Vector3) => byBed(x, y, z)
/** How high the middle of the cloth is where it lies on the floor or on the rug, over whose border it doesn’t bend sharply. */
const groundAt = (x: number, z: number) => {
  const [outX, outZ] = [max(0, abs(x - rug.x) - rug.length), max(0, abs(z - rug.z) - rug.breadth)]
  return lerp(rug.top + 0.003, 0.0055, smoothstep(0.015, 0.07, sqrt(outX * outX + outZ * outZ)))
}
/** Keeps the cloth on the mattress, before the foot of the bed and above the floor and the rug. */
const lie = (places: Float64Array, offset: number) => {
  const gap = 0.012
  let touches = false
  const x = places[offset]
  const y = places[offset + 1]
  const z = places[offset + 2]
  if (x > 1.07 && y < 1) {
    places[offset] = 1.07
    touches = true
  }
  const {breadth, length, round, top} = mattress
  const middleY = (top + 0.3) / 2
  const reach = [length - round, (top - 0.3) / 2 - round, breadth + 0.005 - round]
  const beyond = [abs(x) - reach[0], abs(y - middleY) - reach[1], abs(z) - reach[2]]
  const deepest = max(...beyond)
  if (deepest <= 0) {
    places[offset + 1] = top + gap
    touches = true
  } else if (deepest < round + gap) {
    const [ox, oy, oz] = beyond.map(distance => max(0, distance))
    const distance = sqrt(ox * ox + oy * oy + oz * oz)
    if (distance < round + gap) {
      const push = (round + gap) / distance
      places[offset] = sign(x) * (min(abs(x), reach[0]) + ox * push)
      places[offset + 1] = middleY + sign(y - middleY) * (min(abs(y - middleY), reach[1]) + oy * push)
      places[offset + 2] = sign(z) * (min(abs(z), reach[2]) + oz * push)
      touches = true
    }
  }
  const ground = groundAt(places[offset], places[offset + 2])
  if (places[offset + 1] < ground) {
    places[offset + 1] = ground
    touches = true
  }
  return touches
}

/**
 * One sheet from the hem on the floor to the crane. Its lower part is laid over the bed and settles under its own weight, so it breaks over the edge and gathers on the floor as cloth does. Its upper part is pulled up in a turning column, on which the soft folds straighten into pleats and then into the creases of paper.
 */
export default class Sheet extends CarvedSegment {
  private readonly path = new Path(climb.map(point => inBed(vector(point))), climb.map(() => v(0, 0, 1)))

  /** the middle of the folds where they have flattened out onto the bed */
  private readonly foot = this.path.at(column[held - 1][0]).point

  override apply() {
    const {carving} = this.mesh
    const {detail} = carving
    const fallen = this.fall()
    const outer = [...this.side(fallen, detail, 1).slice(0, -1), this.rim(fallen, detail, 1)]
    const inner = [...this.side(fallen, detail, -1).slice((held + lining) * detail, -1), this.rim(fallen, detail, -1)].toReversed().map(row => row.map(tuck))
    // From there, it goes on into the bed.
    const ends = [inner.at(-1)!.map(({x, y, z}) => v(x, max(mattress.bottom + 0.05, min(sunk, y) - 0.02), max(-inside, min(inside, z)))), [v(this.foot.x, sunk - 0.05, this.foot.z)]]
    const rows = [[this.path.at(0.96).point], ...outer, ...inner, ...ends]
    // Smoothed, the hem might dip into the floor by a hair.
    carving.weave(rows.map(row => row.map(({x, y, z}) => byBed(x, max(0, y), z))), {
      crease: 72,
      sheared: true,
    })
    this.collide(fallen)
  }

  /** What fine creases and a stitched hem add to the face of the sheet, nothing in realtime. The rows are counted from the crane down and from the hem up. */
  protected relief(_isSimple: boolean, _row: number, _fromHem: number, _station: number) {
    return 0
  }

  /** The crease of a pleat at a share of the climb, `lift` above it, for the blades that peel off there. */
  ridge(index: number, share: number, lift = 0) {
    const [mean] = interpolate(column.toReversed(), share)
    return inWorld(this.pleat(share, mean, (index + crease) * perFold / 2, lift))
  }

  /** a place at a distance from the middle of the column */
  private around(share: number, reach: number, place: number) {
    const {point} = this.path.at(share)
    const turn = this.turnAt(share, place)
    return v(point.x + sin(turn) * reach, point.y - 0.1 * reach * cos(turn - 0.6), point.z + cos(turn) * reach)
  }

  /** the pulled up part, by row and station */
  private climbing(row: number, station: number) {
    const [share, mean] = [0, 1].map(k => between(column.map(entry => entry[k]), row))
    return this.pleat(share, mean, station)
  }

  /** the pieces that thrown things bounce off */
  private collide(fallen: Array<Section>) {
    const {carving} = this.mesh
    for (const [from, to] of [[0, 2], [2, 4], [4, 7], [7, 10], [10, 13], [13, 16], [16, held - 1]]) {
      const rows = fallen.slice(from, to + 1).map(row => row.map(inWorld))
      const radius = (column[from][1] + column[to][1]) / 2
      carving.collider(rows.flat(), PI * radius ** 2 * 0.85 * middle(rows[0]).distanceTo(middle(rows.at(-1)!)))
    }
    const [outer, inner] = [1, -1].map(face => this.side(fallen, 1, face).map(row => row.map(inWorld)))
    const wide = perFold / 2
    for (let from = held - 1; from < rowCount - 1; from += 4) {
      const to = min(rowCount - 1, from + 4)
      for (let k = 0; k < columns; k += wide) {
        const patch = (rows: Array<Section>) => rows.slice(from, to + 1).map(row => samples(wide + 1, i => row[(k + i) % columns]))
        carving.slab(patch(outer), patch(inner))
      }
    }
  }

  /** Lays the loose part over the bed, folded over its edge without a stretch, and lets it settle under its own weight. */
  private fall(): Array<Section> {
    const start = [...samples(held, row => samples(columns, k => this.climbing(row, k))), ...samples(looseCount, i => samples(columns, k => this.laid(i + 1, k)))]
    const cloth = new Cloth(start.flat(), index => index < held * columns)
    for (let row = held - 1; row < rowCount; row++) {
      for (let k = 0; k < columns; k++) {
        if (row >= held) {
          cloth.tie(numberOf(row, k), numberOf(row, k + 1))
          cloth.tie(numberOf(row, k), numberOf(row, k + 2), 0.5)
        }
        if (row + 1 < rowCount) {
          cloth.tie(numberOf(row, k), numberOf(row + 1, k))
          cloth.tie(numberOf(row, k), numberOf(row + 1, k + 1), 0.4)
          cloth.tie(numberOf(row, k + 1), numberOf(row + 1, k), 0.4)
        }
        if (row + 2 < rowCount) {
          cloth.tie(numberOf(row, k), numberOf(row + 2, k), 0.5)
        }
      }
    }
    cloth.fall(30, lie, {
      drag: 0.1,
      grip: 0.8,
    })
    return samples(rowCount, row => samples(columns, k => cloth.at(numberOf(row, k))))
  }

  /** the same place if the sheet lay flat. The rows follow the edge of the bed wherever the sheet reaches over that. */
  private flat(row: number, station: number) {
    const [start, end] = [this.spread(station), hemAt(station)]
    const [from, to] = [abs(start.z), abs(end.z)]
    const {hanging, lying, turning} = loose
    if (sign(start.z) !== sign(end.z) || to - from < 0.12) {
      return start.lerp(end, row / looseCount)
    }
    const first = max(from, min(edge.from, lerp(from, to, lying / looseCount)))
    const second = min(edge.from + arc, lerp(first, to, turning / (turning + hanging)))
    const distance = row <= lying ? lerp(from, first, row / lying) : (row <= lying + turning ? lerp(first, second, (row - lying) / turning) : lerp(second, to, (row - lying - turning) / hanging))
    return start.lerp(end, (distance - from) / (to - from))
  }

  /** a corner of a pleat: 1 for its crease, 0 for where it goes back under the next one */
  private fold(share: number, mean: number, place: number, height: number, lift: number) {
    return this.around(share, mean * (0.86 + 0.38 * height) + lift, place)
  }

  /** how much farther around the column a station of the hem lies than its even share, in radians */
  private lag(station: number) {
    const {x, z} = hemAt(station)
    const even = 2 * PI * station / columns
    const turn = atan2(x - this.foot.x, z - this.foot.z)
    return 0.86 * atan2(sin(turn - even), cos(turn - even))
  }

  /** a place of the loose part before it settles, by how many rows it is from the sculpted one */
  private laid(row: number, station: number) {
    const [here, before, after] = [station, station - 0.5, station + 0.5].map(k => this.flat(row, k))
    const along = this.flat(row + 0.5, station).sub(this.flat(row - 0.5, station)).normalize()
    const across = after.sub(before)
    // A fold can’t be deep where there is little cloth to it.
    const width = perFold * abs(across.x * along.z - across.z * along.x)
    return this.over(here.x, here.z, station, row / looseCount, width)
  }

  /** Lays a place of the flat sheet over the bed, with the fold it lies on. */
  private over(x: number, flat: number, station: number, way: number, width: number) {
    const {fallen, out, spot} = drop(abs(flat))
    const place = station / perFold
    const index = floor(place)
    const hangs = smoothstep(0, 0.3, fallen)
    const pooled = smoothstep(0.42, 0.56, fallen)
    // Some folds deepen as they hang, others die out. Where the sheet only lies, all of them do.
    const lying = 0.075 * lerp(1, 0.4, smoothstep(0.1, 1, way)) * (0.8 + 0.4 * randomOf(index, 32))
    const hanging = (0.1 + 0.035 * (2 * randomOf(index, 36) - 1) * smoothstep(0.05, 0.4, fallen)) * lerp(1, 0.7, pooled)
    const inner = smoothstep(0, 0.12, min(0.94 - x, x + 0.22))
    // Where the sheet hangs in broad folds, each of them breaks into two.
    const u = swing(place - index, index)
    const split = 0.8 * smoothstep(0.26, 0.38, width) * hangs
    const profile = lerp(sin(PI * u) ** 1.2, 0.4 * sin(PI * u) + 0.6 * abs(sin(2 * PI * u)) ** 1.1, split)
    const ridge = profile * lerp(0.4, 1, inner) * min(0.5 * width, lerp(lying, hanging, hangs))
    const second = min(0.03, 0.08 * width) * (1 + sin(2 * PI * place * 1.4 + 2.4 * wander(place, 33) + 3 * fallen)) * hangs * inner
    const buckle = 0.012 * (1 + sin(15 * abs(flat) + 3 * wander(place, 35))) * pooled
    const lift = ridge + second + buckle
    const sway = 0.035 * wander(place, 37) * hangs * inner
    return v(x + sway, spot.y + out.y * lift, sign(flat) * (spot.z + out.z * lift))
  }

  /** a place on the pulled up part, by its share of the climb */
  private pleat(share: number, mean: number, station: number, lift = 0) {
    const place = station / perFold
    const paper = smoothstep(0.27, 0.41, share)
    const round = this.wound(share, mean, place, lift)
    if (paper > 0) {
      // Between their creases, the strips of a pleat are flat.
      const pleat = floor(2 * place) / 2
      const across = 2 * (place - pleat)
      const [from, ridge, to] = [0, crease, 1].map(corner => this.fold(share, mean, pleat + corner / 2, corner === crease ? 1 : 0, lift))
      round.lerp(across < crease ? from.lerp(ridge, across / crease) : ridge.lerp(to, (across - crease) / (1 - crease)), paper)
    }
    const flat = smoothstep(0.23, 0.095, share)
    if (flat === 0) {
      return round
    }
    const {point} = this.path.at(share)
    const turn = this.turnAt(share, place)
    const width = (this.turnAt(share, place + 0.06) - this.turnAt(share, place - 0.06)) / 0.12 * mean
    const laid = this.over(point.x + sin(turn) * mean, point.z + cos(turn) * mean, station, 0, width)
    // It never dips into the bed, and comes to lie on it without an edge.
    const soft = max(0, 0.09 - abs(round.y - laid.y)) / 0.09
    round.y = max(round.y, laid.y) + soft ** 2 * 0.0225
    return round.lerp(laid, flat)
  }

  /** The hem on one face, with twice as many stations as the rows above it. The outline of the sheet is what shows its corners the most. */
  private rim(fallen: Array<Section>, detail: number, face: number): Section {
    const row = rowCount - 1
    return samples(2 * columns * detail, k => {
      const station = k / (2 * detail)
      const point = this.smooth(fallen, row, station)
      const down = point.clone().sub(this.smooth(fallen, row - 1 / detail, station))
      const around = this.smooth(fallen, row, station + 1 / detail).sub(this.smooth(fallen, row, station - 1 / detail))
      return this.skin(point, down, around, detail, row, station, face)
    })
  }

  /** One face of the sheet, `detail` times as fine as it has fallen. */
  private side(fallen: Array<Section>, detail: number, face: number): Array<Section> {
    const count = (rowCount - 1) * detail
    const width = columns * detail
    const middles = samples(count + 1, i => samples(width, k => {
      const [row, station] = [i / detail, k / detail]
      const sculpted = smoothstep(held - 1, held - 5, row)
      const place = sculpted < 1 ? this.smooth(fallen, row, station) : this.climbing(row, station)
      return sculpted > 0 && sculpted < 1 ? place.lerp(this.climbing(row, station), sculpted) : place
    }))
    return middles.map((row, i) => row.map((point, k) => {
      const down = middles[min(count, i + 1)][k].clone().sub(middles[max(0, i - 1)][k])
      const around = row[(k + 1) % width].clone().sub(row.at(k - 1)!)
      return this.skin(point, down, around, detail, i / detail, k / detail, face)
    }))
  }

  /** a place on one face of the sheet, by its middle and by the ways down and around there */
  private skin(point: Vector3, down: Vector3, around: Vector3, detail: number, row: number, station: number, face: number) {
    const out = down.clone().cross(around).normalize()
    const relief = this.relief(detail === 1, row, rowCount - 1 - row, station)
    return point.clone().addScaledVector(out, face * thickness(row) + relief)
  }

  /** the smooth surface through the places where the cloth has come to rest */
  private smooth(fallen: Array<Section>, row: number, station: number) {
    const i = min(rowCount - 2, floor(row))
    const k = floor(station)
    return through(samples(4, a => through(samples(4, b => fallen[max(0, min(rowCount - 1, i - 1 + a))][(k - 1 + b + columns) % columns]), station - k)), row - i)
  }

  /** where a place of the last sculpted row is if the sheet lay flat */
  private spread(station: number) {
    const mean = column[held - 1][1]
    const turn = 2 * PI * station / columns + this.lag(station)
    return v(this.foot.x + sin(turn) * mean, 0, this.foot.z + cos(turn) * mean)
  }

  /** the direction from the middle of the column to a place across its folds */
  private turnAt(share: number, place: number) {
    const paper = smoothstep(0.27, 0.41, share)
    // The folds are wound around it. On the way, some of them grow at the cost of their neighbors.
    const crowd = 0.34 * sin(2 * PI * place / folds * 5 + 9 * share) * (1 - paper) + 0.3 * (1 - 0.6 * paper) * sin(4 * PI * place / folds + 1)
    const wound = 2 * PI * (place + crowd) / folds + 2.5 * smoothstep(0.08, 0.5, share)
    return lerp(wound, 2 * PI * place / folds + this.lag(place * perFold), smoothstep(0.4, 0.095, share))
  }

  /** a place on the round folds of the column */
  private wound(share: number, mean: number, place: number, lift: number) {
    const index = (floor(place) + folds) % folds
    // No two folds are alike, and some are only shallow where the column is narrowest.
    const waist = smoothstep(0.62, 0.48, share) * smoothstep(0.2, 0.36, share)
    const strength = (0.7 + 0.6 * randomOf(index, 31)) * (index % 3 === 1 ? 1 - 0.5 * waist : 1 + 0.12 * waist)
    const height = sin(PI * swing(place - floor(place), index)) ** 0.8
    return this.around(share, mean * (1 + 0.62 * strength * (height - 0.55)) + lift, place)
  }
}
