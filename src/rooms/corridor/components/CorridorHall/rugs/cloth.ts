import type {RugPattern} from './Cartoon.ts'

import StableRandom from 'stable-random'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import corridorHall, {corridorHallRugs} from '#src/lib/gallery/corridorHall.ts'

/** A chart per design and one for the end cords. Eight centimeters of binding color beyond each edge keep neighboring charts out of the mip chain in the distance. */
export const chartLayout = ({designs}: RugPattern) => {
  const columns = Math.min(4, designs + 1)
  return {
    columns,
    rows: Math.ceil((designs + 1) / columns),
  }
}
export const tileWidth = 2.16
export const tileHeight = 3.56

/** A single indexed surface. The oak floor retains the collision and the existing acoustic footprints. */
export default function cloth(pattern: RugPattern) {
  const {designs, thickness, fringe} = pattern
  const {columns, rows} = chartLayout(pattern)
  const positions: Array<number> = []
  const uv: Array<number> = []
  const loom: Array<number> = []
  const triangles: Array<number> = []
  const vertex = (x: number, y: number, z: number, u: number, v: number, tile: number, shade: number) => {
    positions.push(x, corridorHall.floorY + y, z)
    uv.push(u, v)
    loom.push((tile % columns + 0.5) / columns, (Math.floor(tile / columns) + 0.5) / rows, shade, Number(tile === designs))
  }
  const quad = (start: number, stride: number) => {
    triangles.push(start, start + stride, start + 1, start + stride, start + stride + 1, start + 1)
  }
  const count = 64
  for (const [bay, {center: [cx, cz], size: [width, length]}] of corridorHallRugs.entries()) {
    const half = width / 2
    const end = length / 2
    const xs = stations(half, 6)
    const zs = stations(end, 10)
    // Not quite square off the loom. Pull in the corners just a little.
    const bend = (x: number) => 0.005 * Math.sin(4 * x + bay) + 0.0025 * Math.sin(12 * x - bay)
    const seed = new StableRandom({seed: bay})
    // Four rolls per knot and four per strand. Draw the whole lot at once.
    const strands = 3
    const random = seed.bytes({size: xs.length * zs.length + 2 * count * (4 + 4 * strands)})
    let next = 0
    const roll = () => random[next++] / 255
    for (const [row, z] of zs.entries()) {
      for (const [column, x] of xs.entries()) {
        if (row && column) {
          const corner = positions.length / 3 - xs.length - 1
          // Take the diagonal from the outer corner to the high point. No
          // sliver of fabric in the plane of the floor at either corner.
          if (column === 1 && row === 1 || column === xs.length - 1 && row === zs.length - 1) {
            triangles.push(corner, corner + xs.length, corner + xs.length + 1, corner, corner + xs.length + 1, corner + 1)
          } else {
            quad(corner, xs.length)
          }
        }
        const edge = Math.min(half - Math.abs(x), end - Math.abs(z))
        const pinch = 0.003 * (x / half * z / end) ** 16
        const height = edge === 0 ? 0 : (edge < 0.01 ? 0.73 : 0.94 + roll() * 0.06)
        const shade = edge === 0 ? 0.23 : (edge < 0.01 ? 0.85 : 1)
        vertex(cx + x + bend(z) - x * pinch, height * thickness, cz + z + bend(x) - z * pinch, x, z, bay % designs, shade)
      }
    }
    // Tapered bunches of warp emerge from under the rolled lip. A common sweep
    // over a few knots, a higher crown at each knot, a ragged line at the tips.
    const spacing = (width - 0.06) / count
    for (const sign of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * spacing
        const extent = fringe * (0.81 + 0.22 * roll() + 0.07 * Math.cos(i * 0.83))
        const sweep = 0.011 * Math.sin(i * 0.39 + bay) + 0.003 * (roll() - 0.5)
        const shade = 0.72 + roll() * 0.28
        const tie = 0.008 + 0.007 * roll()
        // Follow the interpolated edge precisely, including the pinched corners.
        const last = xs.findIndex(column => column > x)
        const w = (x - xs[last - 1]) / (xs[last] - xs[last - 1])
        const edge = (column: number) => bend(column) - sign * end * 0.003 * (column / half) ** 16
        const baseZ = cz + sign * end + edge(xs[last - 1]) * (1 - w) + edge(xs[last]) * w
        const baseX = cx + x + bend(sign * end)
        const thread = (across: number, along: number, height: number, u: number, v: number, value: number) => {
          vertex(baseX + across * spacing * sign + sweep * along / fringe, height, baseZ + sign * along, u, v, designs, shade * value)
        }
        quad(positions.length / 3, 2)
        for (const side of [-1, 1]) {
          thread(side * 0.4, -0.007, 0.002, side * 0.28, -1.5, 0.38)
        }
        for (const side of [-1, 1]) {
          thread(side * 0.29, tie, 0.0054, side * 0.28, -0.88, 1)
        }
        // Split each knot into loose cords with independently frayed tips.
        for (let j = 0; j < strands; j++) {
          quad(positions.length / 3, 2)
          const to = extent * (0.68 + roll() * 0.38)
          const split = (j + 0.5) / strands - 0.5
          const drift = split * 0.74 + 0.084 * (roll() - 0.5)
          for (const side of [-1, 1]) {
            thread(split * 0.58 + side * 0.29 / strands, tie, 0.0054, side * 0.28, -0.8, 0.57)
          }
          for (const side of [-1, 1]) {
            thread(drift + side * 0.17 / strands, to - 0.005 * roll(), 0, side * 0.28, 1.48, 0.64)
          }
        }
      }
    }
  }
  const geometry = new BufferGeometry
  geometry.setIndex(triangles)
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setAttribute('loom', new Float32BufferAttribute(loom, 4))
  geometry.computeVertexNormals()
  return geometry
}

/** Stations for the cloth, with two more at either end for the turn of the binding down to the oak. */
function stations(half: number, steps: number) {
  const field = Array.from({length: steps + 1}, (_, i) => (half - 0.018) * (2 * i / steps - 1))
  return [-half, 0.005 - half, ...field, half - 0.005, half]
}
