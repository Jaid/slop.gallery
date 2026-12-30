import type {Design} from './Cartoon.ts'

import StableRandom from 'stable-random'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {siennaRugSize} from '#src/lib/gallery/sienna.ts'

const [width, depth] = siennaRugSize
// More rows at the edge for the rounded overcasting. The bottom of the roll seats in the boards (y = 1 mm).
function rows(span: number) {
  const half = span / 2
  const intervals = Math.round(span / 0.26)
  const inside = Array.from({length: intervals + 1}, (_, i) => (i / intervals - 0.5) * (span - 0.08))
  return [-half, -half + 0.001, -half + 0.004, -half + 0.012, ...inside, half - 0.012, half - 0.004, half - 0.001, half]
}

/** A single surface for wool and warp ends. UVs follow the loom (meters), not the slight meander of the selvages. */
export default class CarpetGeometry extends BufferGeometry {
  constructor({height, fringe}: Design) {
    super()
    const vertices: Array<number> = []
    const uv: Array<number> = []
    const binding: Array<number> = []
    const indices: Array<number> = []
    const random = new StableRandom({seed: 'Sienna'})
    const roll = () => random.next().roll() - 0.5
    const xs = rows(width)
    const zs = rows(depth)
    const inset = (x: number) => 0.003 * (1 + Math.cos(x * 3.8) * 0.6 + Math.sin(x * 10.1) * 0.4)
    const end = (x: number, side: number) => side * (depth / 2 - inset(x * side))
    for (const [j, z] of zs.entries()) {
      for (const [i, x] of xs.entries()) {
        const edge = Math.min(width / 2 - Math.abs(x), depth / 2 - Math.abs(z))
        const turn = Math.min(1, Math.sqrt(edge / 0.012))
        const y = edge === 0 ? 0.0008 : (height - 0.00045 + roll() * 0.0009) * (1 - 0.88 * (1 - turn) ** 2)
        vertices.push(x * (1 - inset(z * Math.sign(x)) * 2 / width), y, end(x, Math.sign(z)) * Math.abs(z) * 2 / depth)
        uv.push(x, z)
        binding.push(0.35 + turn * 0.65, 0, x, z)
        if (!i || !j) {
          continue
        }
        const k = j * xs.length + i
        indices.push(k - xs.length - 1, k - 1, k, k, k - xs.length, k - xs.length - 1)
      }
    }
    // Tied bundles: broad roots under the roll, tight necks, then three splayed, uneven ends resting on the wood.
    const count = Math.floor((width - 0.04) / fringe.spacing)
    const pitch = (width - 0.04) / count
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * pitch
        const z = end(x, side)
        const length = fringe.length * (1 + 0.09 * Math.sin(x * 23 + side) + roll() * 0.33)
        const lean = 0.006 * Math.sin(13 * x + side) + 0.005 * Math.sin(5 * x) + roll() * 0.002
        const color = 0.91 + roll() * 0.34
        const tip = 0.958 + roll() * 0.106
        const bend = roll() * 0.0016
        const start = vertices.length / 3
        // Between each pair of forked threads, store a second position with the gaps closed.
        // Neighboring bundles share their left and right outlines at this scale.
        const thread = (u: number, t: number, h: number, shade: number, farU: number, farT: number, spread = 1) => {
          const run = t * length
          vertices.push(x + side * u * spread * pitch + lean * run / fringe.length + bend * Math.sin(t * Math.PI), h, z + side * run)
          // Follow the cords through the knot rather than projecting the fiber grain onto a pinched bundle.
          uv.push(u * pitch, run)
          const farX = x + side * farU * pitch
          const farZ = end(farX, side) + side * farT * fringe.length * (1 + 0.069 * Math.sin(farX * 23 + side))
          binding.push(shade * color, 1, farX, farZ)
        }
        const pinch = 0.14 + roll() * 0.045
        const flare = 0.825 + roll() * 0.17
        const first = 0.949 + roll() * 0.15
        const last = 0.975 + roll() * 0.166
        thread(-0.49, -0.07, 0.003, 0.08, -0.5, -0.05)
        thread(0.49, -0.07, 0.003, 0.08, 0.5, -0.05)
        thread(-0.48, pinch, 0.006, 1.05, -0.5, 0.14, 0.71)
        thread(0.48, pinch - 0.034, 0.006, 1.08, 0.5, 0.14, 0.73)
        thread(-0.48, pinch + 0.056, 0.003, 0.21, -0.5, 0.2, 0.53)
        thread(0.48, pinch + 0.04, 0.003, 0.33, 0.5, 0.2, 0.5)
        thread(-0.46, 0.42, 0.002, 0.29, -0.5, 0.42, flare)
        thread(0.46, 0.42, 0.0024, 0.44, 0.5, 0.42, flare)
        thread(-0.385, first, 0.0014, 0.43, -0.5, 0.839)
        thread(-0.261, first + roll() * 0.066, 0.0014, 0.91, -0.16, tip)
        thread(-0.153, 0.59 + roll() * 0.1, 0.0037, 1.15, -0.16, 0.59)
        thread(-0.074, tip + roll() * 0.039, 0.0014, 0.89, -0.16, tip)
        thread(0.083, tip + roll() * 0.04, 0.0014, 0.66, 0.16, tip)
        thread(0.162, 0.59 + roll() * 0.1, 0.0035, 1.09, 0.16, 0.59)
        thread(0.236, last + roll() * 0.055, 0.0014, 0.8, 0.16, tip)
        thread(0.392, last, 0.0014, 0.4, 0.5, 0.839)
        for (let k = start; k < start + 6; k += 2) {
          indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
        }
        for (const n of [6, 8, 9, 6, 9, 10, 6, 10, 7, 10, 13, 7, 10, 11, 12, 10, 12, 13, 13, 14, 7, 7, 14, 15]) {
          indices.push(start + n)
        }
      }
    }
    this.setAttribute('position', new Float32BufferAttribute(vertices, 3))
    this.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    this.setAttribute('binding', new Float32BufferAttribute(binding, 4))
    this.setIndex(indices)
    this.computeVertexNormals()
  }
}
