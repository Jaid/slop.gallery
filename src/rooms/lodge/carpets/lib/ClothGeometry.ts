import type {StableSeed} from 'stable-random'

import StableRandom from 'stable-random'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

export type Cloth = {
  /** the loose ends of the warp at both short ends, in knotted bundles */
  fringe?: {
    length: number
    spacing: number
  }
  /** how broad the turn of its edges down to the boards is */
  roll: number
  seed: StableSeed
  /** along x and z, without the fringe */
  size: readonly [number, number]
  /** how far its edges may wander from straight */
  stray: number
  thickness: number
}

/** how far apart the points inside the cloth lie at most, in meters */
const spacing = 0.15
const cordsPerBundle = 3
/** Where the points of the cloth lie along one of its sides: evenly inside, and closer where its edges turn down. */
function stations(length: number, roll: number) {
  const half = length / 2
  const turn = [0, 0.1, 0.35, 1].map(share => half - share * roll)
  const inner = half - roll
  const count = Math.ceil(inner * 2 / spacing)
  const inside = Array.from({length: count - 1}, (_, index) => (2 * (index + 1) / count - 1) * inner)
  return [...turn.map(at => -at), ...inside, ...turn.toReversed()]
}

/**
 * A cloth lying on the boards at y = 0 in one surface with its fringe, its edges turned down all round and a little off straight, as a loom leaves them.
 *
 * `uv` tells where every point lies on the loom in meters, which is where it would be on a perfectly straight carpet. On a cord of the fringe, it is how far across the cord it lies, from −1 to 1, and how far along, from a start of its own. `yarn` holds how much light reaches the point, whether it belongs to the fringe, how far along z it has to move for the cords to close up into a band and how far across its bundle it lies then, from −1 to 1.
 */
export default class ClothGeometry extends BufferGeometry {
  constructor({fringe, roll, seed, size: [width, depth], stray, thickness}: Cloth) {
    super()
    const random = new StableRandom({seed})
    const even = () => random.next().roll() - 0.5
    const [phaseX, phaseZ] = [even() * 9, even() * 9]
    const positions: Array<number> = []
    const uv: Array<number> = []
    const yarn: Array<number> = []
    const triangles: Array<number> = []
    const vertex = (x: number, y: number, z: number, u: number, v: number, shade: number, loose = 0, close = 0, across = 0) => {
      positions.push(x, y, z)
      uv.push(u, v)
      yarn.push(shade, loose, close, across)
    }
    /** How far an edge lies inside of where it would be on a straight carpet, at `at` along it. */
    const inset = (at: number, phase: number) => stray * (0.5 + 0.3 * Math.sin(at * 2.3 + phase) + 0.2 * Math.sin(at * 6.7 - phase))
    const placeX = (x: number, z: number) => x - 2 * x / width * inset(z, phaseX + Math.sign(x))
    const placeZ = (x: number, z: number) => z - 2 * z / depth * inset(x, phaseZ + Math.sign(z))
    const xs = stations(width, roll)
    const zs = stations(depth, roll)
    for (const [row, z] of zs.entries()) {
      for (const [column, x] of xs.entries()) {
        const edge = Math.min(width / 2 - Math.abs(x), depth / 2 - Math.abs(z))
        const turn = Math.min(1, edge / roll)
        const rise = Math.sqrt(1 - (1 - turn) ** 2)
        vertex(placeX(x, z), Math.max(0.0005, rise * thickness * (1 + even() * 0.1)), placeZ(x, z), x, z, 0.5 + 0.5 * rise)
        if (!row || !column) {
          continue
        }
        const last = row * xs.length + column
        const [a, b, c] = [last - xs.length - 1, last - 1, last - xs.length]
        // The diagonal of a corner runs out to its tip, so no flat triangle lies on the boards there.
        const falling = x > 0 !== z > 0
        triangles.push(...falling ? [a, b, c, b, last, c] : [a, b, last, a, last, c])
      }
    }
    if (fringe) {
      const count = Math.floor((depth - roll * 2) / fringe.spacing)
      const pitch = (depth - roll * 2) / count
      for (const side of [-1, 1]) {
        for (let bundle = 0; bundle < count; bundle++) {
          const z = (bundle + 0.5 - count / 2) * pitch
          const from = placeX(side * width / 2, z)
          const at = placeZ(side * width / 2, z)
          // Neighboring bundles lie much the same way.
          const sweep = 0.2 * Math.sin(z * 9 + side) + 0.12 * Math.sin(z * 31) + even() * 0.1
          const knot = 0.009 + even() * 0.003
          const tint = 0.92 + even() * 0.2
          for (let cord = 0; cord < cordsPerBundle; cord++) {
            const spread = (cord + 0.5) / cordsPerBundle - 0.5
            const length = fringe.length * (0.94 + even() * 0.26)
            const bend = even() * 0.22
            // No two cords are twisted in step.
            const twist = even() * 0.02 + 0.02
            const shade = tint * (1 + even() * 0.16)
            // Out from under the edge, drawn together in a knot, then down to the boards, splaying and curling on the way.
            const steps = [
              [-0.005, 0.5, 0.5, thickness * 0.5, 0.5],
              [knot * 0.6, 0.42, 0.62, thickness * 0.48, 1],
              [knot, 0.34, 0.6, thickness * 0.3 + 0.003, 1.05],
              [knot * 1.6, 0.4, 0.5, 0.0044, 0.7],
              [knot + (length - knot) * 0.45, 0.66, 0.68, 0.0034, 1],
              [knot + (length - knot) * 0.78, 0.76, 0.66, 0.0026, 0.96],
              [length, 0.88, 0.36, 0.001, 0.84],
            ] as const
            for (const [step, [out, splay, breadth, height, light]] of steps.entries()) {
              const reach = Math.max(0, out) / fringe.length
              const lean = sweep * reach * fringe.length
              const middle = spread * splay * pitch + lean + bend * Math.sin(reach * 2.4) * 0.3 * fringe.length
              for (const edge of [-1, 1]) {
                const beside = middle + edge * breadth * pitch / cordsPerBundle
                // Closed up, every cord fills its own share of the bundle’s width.
                const share = spread + edge * 0.5 / cordsPerBundle
                vertex(from + side * out, height, at + side * beside, edge, out + twist, light * shade, 1, side * (share * pitch + lean - beside), share * 2)
              }
              if (!step) {
                continue
              }
              const last = positions.length / 3 - 1
              triangles.push(last - 3, last - 2, last - 1, last - 2, last, last - 1)
            }
          }
        }
      }
    }
    this.setAttribute('position', new Float32BufferAttribute(positions, 3))
    this.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    this.setAttribute('yarn', new Float32BufferAttribute(yarn, 4))
    this.setIndex(triangles)
    this.computeVertexNormals()
  }
}
