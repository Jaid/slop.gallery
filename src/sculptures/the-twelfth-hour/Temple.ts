import type {Course} from './ashlar.ts'
import type {PedestalShape} from './Pedestal.ts'
import type {Side} from './shapes.ts'

import {smoothstep} from 'math'

import {circle, curve, samples, v} from '../lib/sections.ts'
import ashlar from './ashlar.ts'
import Pedestal from './Pedestal.ts'
import {sides} from './shapes.ts'
import StrokedSegment from './StrokedSegment.ts'

const {cos, max, PI, sin} = Math
/** the top of the foundation */
const floor = 0.148
/** the floor of the gate */
const landing = 0.46
/** how many steps lead from one to the other, how deep and how high each of them is, and from where to where they run */
const stairs = {
  arris: 0.006,
  back: 0.33,
  bottom: floor - 0.026,
  count: 9,
  half: 0.309,
  rise: (landing - floor) / 9,
  start: 1.396,
  stride: 0.081,
} as const
/** what the columns of a portico stand on */
export const podium: PedestalShape = {
  arris: 0.021,
  base: [[0.137, 0.37, 0.469], [0.203, 0.37, 0.469]],
  cornice: [[0.37, 0.365, 0.45], [0.402, 0.365, 0.45]],
  face: [[0.222, 0.356, 0.45], [0.352, 0.35, 0.421]],
}
/** a column from its foot to its capital: height and radius */
const stalk = [
  [0.397, 0],
  [0.394, 0.123],
  [0.431, 0.123],
  [0.456, 0.092],
  [0.793, 0.068],
  [0.822, 0.087],
  [0.837, 0.087],
  [0.85, 0.072],
  [0.895, 0.082],
  [0.986, 0.141],
  [1.012, 0.141],
  [1.02, 0.1],
  [1.03, 0],
]

/** The gate the night ends at: two battered towers with a passage between them, stairs on both ends and a portico on either side of the ones behind. */
export default class Temple extends StrokedSegment {
  override apply() {
    this.foundation()
    this.gate()
    for (const side of sides) {
      this.stairs(side)
      this.pylon(side)
      this.portico(side)
    }
    this.emblems()
  }

  protected getPodium(x: number, z: number) {
    return new Pedestal(this.mesh, podium, x, z)
  }

  /** how far the petals of a papyrus capital stand out */
  protected petals(_isSimple: boolean, _height: number, _angle: number) {
    return 0
  }

  /** a battered tower beneath a flaring cavetto */
  protected pylon(side: Side) {
    this.block(0.674 * side, 0.016, [
      [0.137, 0.439, 0.515],
      [0.223, 0.439, 0.515],
      [0.247, 0.418, 0.495],
      [0.251, 0.407, 0.484],
      [0.924, 0.325, 0.352],
      [0.938, 0.34, 0.364],
      [0.962, 0.346, 0.372],
      [0.982, 0.332, 0.357],
      [1.012, 0.337, 0.365],
      [1.053, 0.358, 0.384],
      [1.087, 0.393, 0.416],
      [1.119, 0.393, 0.416],
    ], {
      arris: 0.02,
      cuts: [6],
    })
  }

  private block(x: number, z: number, courses: ReadonlyArray<Course>, {arris, cuts}: {
    arris?: number
    cuts?: Array<number>
  } = {}) {
    this.mesh.carving.loft(() => ashlar(x, z, courses, arris), cuts, false, 32)
  }

  /** a bundle of reeds that opens into a papyrus */
  private column(x: number, z: number) {
    const {carving} = this.mesh
    carving.loft(detail => curve(stalk, detail, {crease: 52}).map(([height, radius]) => circle(radius ? 10 * detail : 1, angle => {
      const shaft = 0.021 * smoothstep(0.431, 0.456, height) * smoothstep(0.822, 0.793, height)
      const depth = shaft + 0.012 * smoothstep(0.837, 0.85, height) * smoothstep(1.012, 0.986, height)
      const out = radius - depth * (0.5 - 0.5 * cos(5 * angle)) ** 2 + this.petals(detail === 1, height, angle)
      return v(x + out * sin(angle), height, z + out * cos(angle))
    })), [6], false, 55)
    // The capital hides the abacus that carries the roof.
    carving.weave(ashlar(x, z, [[1, 0.09, 0.09], [1.062, 0.09, 0.09]]), {crease: 35})
  }

  /** The winged sun above the entrance has a mate on the far side of the lintel: a crescent moon. */
  private emblems() {
    const {carving} = this.mesh
    carving.unite(() => {
      this.cabochon(v(0, 0.971, 0.449), [0.068, 0.068, 0.039], {
        stations: 14,
        steps: 6,
      })
      for (const side of sides) {
        for (let i = 0; i < 3; i++) {
          const height = 0.991 - 0.029 * i
          this.stroke([
            [0.035, height, 0.449, 0],
            [0.092, height - 0.005, 0.461, 0.018],
            [0.186, height, 0.459, 0.017],
            [0.31 - 0.031 * i, height + 0.021, 0.468, 0.012],
            [0.366 - 0.044 * i, height + 0.026, 0.474, 0],
          ].map(([x, y, z, thick]) => [v(side * x, y, z - 0.01 * i), thick]))
        }
      }
    })
    carving.unite(() => carving.loft(detail => samples(15 * detail + 1, i => {
      const t = i / (15 * detail)
      const turn = 1.846 * (2 * t - 1)
      return circle(t === 0 || t === 1 ? 1 : 7 * detail, angle => {
        const radius = 0.08 + 0.022 * sin(PI * t) * cos(angle)
        return v(1.47 * radius * sin(turn), 1.012 - radius * cos(turn), -0.449 - 0.035 * sin(angle) * sin(PI * t))
      })
    })))
    this.cabochon(v(0, 1.001, -0.456), [0.048, 0.048, 0.036], {
      stations: 12,
      steps: 5,
    })
  }

  private foundation() {
    this.mesh.carving.foot(() => ashlar(0, 0, [
      [0, 1.181, 1.452],
      [0.028, 1.216, 1.487],
      [0.071, 1.216, 1.487],
      [0.089, 1.198, 1.469],
      [0.092, 1.153, 1.424],
      [0.115, 1.153, 1.424],
      [0.126, 1.173, 1.444],
      [floor, 1.173, 1.444],
    ], 0.192), [4])
  }

  /** the passage, with a clear line of sight right through the building */
  private gate() {
    this.block(0, 0, [[0.142, 0.435, 0.33], [landing, 0.435, 0.33]])
    for (const side of sides) {
      this.block(0.285 * side, 0, [[landing - 0.024, 0.106, 0.462], [0.909, 0.087, 0.419]], {arris: 0.011})
    }
    this.block(0, 0, [
      [0.89, 0.389, 0.432],
      [0.951, 0.389, 0.432],
      [0.959, 0.401, 0.44],
      [0.973, 0.392, 0.435],
      [1.01, 0.403, 0.451],
      [1.033, 0.426, 0.481],
      [1.055, 0.426, 0.481],
    ], {arris: 0.008})
  }

  /** a roof on four columns */
  private portico(side: Side) {
    const x = 0.745 * side
    this.getPodium(x - side * 0.012, -0.864).apply()
    this.block(x, -0.86, [
      [1.045, 0.35, 0.507],
      [1.119, 0.35, 0.507],
      [1.134, 0.312, 0.442],
      [1.18, 0.33, 0.455],
      [1.196, 0.36, 0.476],
      [1.224, 0.36, 0.476],
    ], {arris: 0.01})
    for (const across of sides) {
      for (const along of sides) {
        this.column(x + 0.171 * across, -0.91 + 0.211 * along)
      }
    }
  }

  /** a flight of steps between two balustrades, one of them in the light and the other one in the shade of the porticos */
  private stairs(end: Side) {
    const {carving} = this.mesh
    const {arris, back, bottom, count, half, rise, start, stride} = stairs
    const steps = samples(count, i => ({
      from: start - i * stride,
      to: i === count - 1 ? back : start - (i + 1) * stride,
      top: floor + (i + 1) * rise,
    }))
    // Seen from the side, a flight is a comb. It is lofted across, so nothing is spent on what the steps hide from each other.
    const comb = [...steps.flatMap(({from, top}) => [[from, top - rise], [from, top - arris], [from - arris, top]]), [back, landing], [back, bottom], [start, bottom]]
    const flank = (x: number) => comb.map(([z, y]) => v(x, y, end * z))
    // All of the comb can be seen from its lower end at the back, so its flanks fan out from there.
    const root = (x: number) => [v(x, bottom + 0.01, end * (back + 0.01))]
    carving.weave([root(-half), flank(-half), flank(half), root(half)], {crease: 36})
    // Two steps share a collider.
    for (let i = 0; i < count; i += 2) {
      const pair = steps.slice(i, i + 2)
      const corners = pair.flatMap(({from, to, top}) => [from, to].flatMap(z => [[z, bottom], [z, top]]))
      const area = pair.reduce((sum, {from, to, top}) => sum + (from - to) * (top - bottom), 0)
      carving.collider([-half, half].flatMap(x => corners.map(([z, y]) => v(x, y, end * z))), 2 * half * area)
    }
    for (const side of sides) {
      const x = 0.343 * side
      /** where the balustrade stops rising along the stairs */
      const bend = 0.738
      const tip = (z: number) => [v(x, 0.16, end * z)]
      carving.loft(() => [tip(start), ...[start, bend, 0.332].map(z => {
        const height = landing + 0.051 - max(0, z - bend) * rise / stride
        return [[-0.046, 0.124], [0.046, 0.124], [0.046, height - 0.015], [0.039, height], [-0.039, height], [-0.046, height - 0.015]].map(([across, y]) => v(x + across, y, end * z))
      }), tip(0.332)], [2], false, 32)
    }
  }
}
