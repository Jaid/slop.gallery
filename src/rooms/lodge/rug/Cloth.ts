import StableRandom from 'stable-random'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import lodgeInterior from '#src/lib/gallery/lodgeInterior/layout.ts'

const {size: [width, depth], thickness} = lodgeInterior.rug
export const halfWidth = width * 500
export const halfDepth = depth * 500

/** Clockwise in millimeters, as seen from the sofa. The same cut draws the borders and shapes the rolled hem. */
export type Point = readonly [x: number, y: number]
export type Cut = (inset: number) => Array<Point>

export const rectangle: Cut = inset => {
  const w = halfWidth - inset
  const h = halfDepth - inset
  return [[-w, -h], [w, -h], [w, h], [-w, h]]
}

/** Subdivide long edges for the small deviations of the loom. Use the same divisions on every course. */
function outline(cut: Cut) {
  const corners = cut(0)
  const counts = corners.map(([x, y], i) => {
    const [u, v] = corners[(i + 1) % corners.length]
    return Math.ceil(Math.hypot(u - x, v - y) / 48)
  })
  return (inset: number) => {
    const points = cut(inset)
    return points.flatMap(([x, y], i) => {
      const [u, v] = points[(i + 1) % points.length]
      return Array.from({length: counts[i]}, (_, k): Point => [x + (u - x) * k / counts[i], y + (v - y) * k / counts[i]])
    })
  }
}

/** A flat face and a rounded edge, one draw including the knotted warp ends. All cuts are star-shaped about the center. */
export default class Cloth extends BufferGeometry {
  constructor(cut: Cut, fringe: boolean) {
    super()
    const positions: Array<number> = []
    const binding: Array<number> = []
    const indices: Array<number> = []
    const uv: Array<number> = []
    // +z toward the fire, −x to the sitter’s right. Keep the box’s top UVs for picking.
    const vertex = (x: number, y: number, height: number, across: number, along: number, tassel = 0) => {
      positions.push(-x / 1000, height, -y / 1000)
      uv.push(0.5 - x / (1000 * width), 0.5 + y / (1000 * depth))
      binding.push(across / 1000, along / 1000, tassel)
    }
    const course = outline(cut)
    const rim = course(0)
    const arc = [0]
    for (const [i, [x, y]] of rim.entries()) {
      const [u, v] = rim[(i + 1) % rim.length]
      arc.push(arc[i] + Math.hypot(u - x, v - y))
    }
    // Duplicate the closing vertex so the stitches travel once round the perimeter, never backward across the last panel.
    const stride = rim.length + 1
    for (const [inset, rise] of [[0, 0], [1, 0.55], [4, 0.84], [9, 0.975], [16, 1], [32, 1]]) {
      const points = course(inset)
      for (let i = 0; i < stride; i++) {
        const [x, y] = points[i % rim.length]
        const k = positions.length / 3
        const drag = 0.998 + 0.0012 * Math.sin(x * 0.011 + y * 0.005) + 0.0007 * Math.cos(y * 0.021 - x * 0.007)
        vertex(x * drag, y * drag, thickness * rise, inset, arc[i])
        if (inset && i) {
          indices.push(k - stride - 1, k - 1, k, k, k - stride, k - stride - 1)
        }
      }
    }
    const center = positions.length / 3
    vertex(0, 0, thickness, 1000, 0)
    for (let i = center - stride; i < center - 1; i++) {
      indices.push(center, i + 1, i)
    }
    if (fringe) {
      const random = new StableRandom({seed: 'Warp ends'})
      const roll = () => random.next().roll() - 0.5
      const count = 144
      const pitch = (2 * halfDepth - 36) / count
      for (const side of [-1, 1]) {
        for (let i = 0; i < count; i++) {
          const y = (i - (count - 1) / 2) * pitch
          const shade = 0.91 + roll() * 0.27
          const lean = 4 * Math.sin(0.015 * y + side) + roll()
          const length = 74 + 6 * Math.sin(0.043 * y) + roll() * 17
          const belly = 39
          const curl = 3 * Math.sin(0.024 * y - side)
          const thread = (run: number, offset: number, height: number, light: number) => {
            const across = offset * pitch
            const bend = lean * run / 74 + (run === belly ? curl : 0)
            vertex(side * (halfWidth + run), y + side * across + bend, height, run, across, shade * light)
          }
          // Broad root tucked under the roll, raised knot and a pinch below the tie.
          const row = (run: number, height: number, spread: number, light: number) => {
            const k = positions.length / 3
            thread(run, -spread, height, light)
            thread(run, spread, height, light)
            if (run > 0) {
              indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
            }
          }
          row(-10, 0.004, 0.5, 0.14)
          row(7, 0.005, 0.43, 0.68)
          row(14, 0.007, 0.34, 1.26)
          row(19, 0.003, 0.3, 0.31)
          // Flax splits into three tapering locks with bright crowns and uncut tips of different lengths.
          for (const j of [-1, 0, 1]) {
            const k = positions.length / 3
            const tip = length + roll() * 13
            const light = 1 + roll() * 0.28
            thread(19, j * 0.2 - 0.1, 0.003, 0.31)
            thread(19, j * 0.2 + 0.1, 0.003, 0.31)
            thread(belly, j * 0.26 - 0.13, 0.0017, 0.47)
            thread(belly, j * 0.26, 0.0032, 1.38 * light)
            thread(belly, j * 0.26 + 0.13, 0.0017, 0.47)
            thread(tip - 5 + roll() * 6, j * 0.3 - 0.12, 0.001, 0.55)
            thread(tip, j * 0.3, 0.0012, 1.1 * light)
            thread(tip - 5 + roll() * 6, j * 0.3 + 0.12, 0.001, 0.55)
            indices.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 1, k + 4, k + 3)
            for (const start of [k + 2, k + 3]) {
              indices.push(start, start + 1, start + 3, start + 3, start + 1, start + 4)
            }
          }
        }
      }
    }
    this.setAttribute('position', new Float32BufferAttribute(positions, 3))
    this.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    this.setAttribute('binding', new Float32BufferAttribute(binding, 3))
    this.setIndex(indices)
    this.computeVertexNormals()
  }
}
