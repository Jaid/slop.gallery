import StableRandom from 'stable-random'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import lodgeInterior from './layout.ts'

const {size: [width, depth], thickness} = lodgeInterior.rug
/** in millimeters, like everything about the cloth but its heights */
const [halfWidth, halfDepth] = [width * 500, depth * 500]
type Point = readonly [x: number, y: number]

/** how many bundles the fringe has on either side, and how far apart they are, in millimeters */
const count = 144
export const fringePitch = (2 * halfDepth - 36) / count

/** How far a gathered bundle reaches out at a place along the edge, which lies `offset` of the bundle’s width from its middle. */
const gatheredLength = (at: number, offset: number) => 77 + 6 * Math.sin(0.043 * at) - 13 * (2 * offset) ** 2
/** The outline of the cloth, `inset` from its edge, clockwise as seen from the sofa, cut into pieces of at most 48 mm for the small deviations of the loom, the same ones at every inset. */
function outline(inset: number) {
  const [w, h] = [halfWidth - inset, halfDepth - inset]
  const corners: Array<Point> = [[-w, -h], [w, -h], [w, h], [-w, h]]
  return corners.flatMap(([x, y], i) => {
    const [u, v] = corners[(i + 1) % corners.length]
    const pieces = Math.ceil((i % 2 ? halfDepth : halfWidth) * 2 / 48)
    return Array.from({length: pieces}, (_, k): Point => [x + (u - x) * k / pieces, y + (v - y) * k / pieces])
  })
}

/**
 * The Lodge’s rug as one surface lying on the floor, with its origin in the middle: a flat face that rolls over at its edges, and the warp ends knotted into bundles of three locks along both short sides.
 *
 * Besides its position, every vertex has `binding`: on the cloth how far in from the edge it lies in meters, how far along it and two zeros, on a bundle how far out and how far across it, how light it is and how far across it lies once it is gathered. `gathered` is where it moves in x and z then, as the gaps between the bundles and their locks get too narrow to see.
 */
export default class RugGeometry extends BufferGeometry {
  constructor() {
    super()
    const positions: Array<number> = []
    const gathered: Array<number> = []
    const binding: Array<number> = []
    const indices: Array<number> = []
    // The drawing’s x runs to the sitter’s right and its y toward the sofa.
    const vertex = ([x, y]: Point, rise: number, [across, along, light = 0, farAcross = 0]: readonly [number, number, number?, number?], [farX, farY]: Point = [x, y]) => {
      positions.push(-x / 1000, rise, -y / 1000)
      gathered.push(-farX / 1000, -farY / 1000)
      binding.push(across / 1000, along / 1000, light, farAcross / 1000)
    }
    const rim = outline(0)
    const arc = [0]
    for (const [i, [x, y]] of rim.entries()) {
      const [u, v] = rim[(i + 1) % rim.length]
      arc.push(arc[i] + Math.hypot(u - x, v - y))
    }
    // The first point comes again at the end, so the stitches travel once round the edge and never back across the last piece.
    const stride = rim.length + 1
    for (const [inset, rise] of [[0, 0], [1, 0.55], [4, 0.84], [9, 0.975], [16, 1], [32, 1]]) {
      const points = outline(inset)
      for (let i = 0; i < stride; i++) {
        const [x, y] = points[i % rim.length]
        const k = positions.length / 3
        const drag = 0.998 + 0.0012 * Math.sin(x * 0.011 + y * 0.005) + 0.0007 * Math.cos(y * 0.021 - x * 0.007)
        vertex([x * drag, y * drag], thickness * rise, [inset, arc[i]])
        if (inset && i) {
          indices.push(k - stride - 1, k - 1, k, k, k - stride, k - stride - 1)
        }
      }
    }
    const center = positions.length / 3
    vertex([0, 0], thickness, [1000, 0])
    for (let i = center - stride; i < center - 1; i++) {
      indices.push(center, i + 1, i)
    }
    const random = new StableRandom({seed: 'Warp ends'})
    const roll = () => random.next().roll() - 0.5
    const pitch = fringePitch
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const y = (i - (count - 1) / 2) * pitch
        const shade = 0.91 + roll() * 0.27
        const lean = 4 * Math.sin(0.015 * y + side) + roll()
        const length = 74 + 6 * Math.sin(0.043 * y) + roll() * 17
        const belly = 39
        const curl = 3 * Math.sin(0.024 * y - side)
        const thread = (run: number, offset: number, height: number, light: number, farRun: number, farOffset: number) => {
          const across = offset * pitch
          const bend = lean * run / 74 + (run === belly ? curl : 0)
          vertex([side * (halfWidth + run), y + side * across + bend], height, [run, across, shade * light, farOffset * pitch], [side * (halfWidth + farRun), y + side * farOffset * pitch])
        }
        // A broad root tucked under the roll, a raised knot and a pinch below it.
        const rows = [[-10, 0.004, 0.5, 0.14], [7, 0.005, 0.43, 0.68], [14, 0.007, 0.34, 1.26], [19, 0.003, 0.3, 0.31]]
        for (const [index, [run, height, spread, light]] of rows.entries()) {
          const k = positions.length / 3
          thread(run, -spread, height, light, run, -0.5)
          thread(run, spread, height, light, run, 0.5)
          if (index) {
            indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
          }
        }
        // The flax splits into three tapering locks with bright crowns and uncut tips of different lengths. Gathered, they close their gaps, and each bundle ends in a round tip of its own.
        for (const j of [-1, 0, 1]) {
          const k = positions.length / 3
          const tip = length + roll() * 13
          const light = 1 + roll() * 0.28
          const [from, to] = [(j - 0.5) / 3, (j + 0.5) / 3]
          const [fromEnd, middleEnd, toEnd] = [from, j / 3, to].map(offset => gatheredLength(y + side * offset * pitch, offset))
          thread(19, j * 0.2 - 0.1, 0.003, 0.31, 19, from)
          thread(19, j * 0.2 + 0.1, 0.003, 0.31, 19, to)
          thread(belly, j * 0.26 - 0.13, 0.0017, 0.47, belly, from)
          thread(belly, j * 0.26, 0.0032, 1.38 * light, belly, j / 3)
          thread(belly, j * 0.26 + 0.13, 0.0017, 0.47, belly, to)
          thread(tip - 5 + roll() * 6, j * 0.3 - 0.12, 0.001, 0.55, fromEnd, from)
          thread(tip, j * 0.3, 0.0012, 1.1 * light, middleEnd, j / 3)
          thread(tip - 5 + roll() * 6, j * 0.3 + 0.12, 0.001, 0.55, toEnd, to)
          indices.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 1, k + 4, k + 3)
          for (const start of [k + 2, k + 3]) {
            indices.push(start, start + 1, start + 3, start + 3, start + 1, start + 4)
          }
        }
      }
    }
    this.setAttribute('position', new Float32BufferAttribute(positions, 3))
    this.setAttribute('gathered', new Float32BufferAttribute(gathered, 2))
    this.setAttribute('binding', new Float32BufferAttribute(binding, 4))
    this.setIndex(indices)
    this.computeVertexNormals()
  }
}
