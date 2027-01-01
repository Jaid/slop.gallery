import {Vector3} from 'three/webgpu'

import TriangleSoup from './TriangleSoup.ts'

const down = new Vector3(0, -1, 0)

/** A gilt rosette under the Salon’s ceiling at height `y` at the plan point: a domed boss in a ring of eight veined petals, flush with the ceiling at its rim. */
export default function salonRosette([x, z]: readonly [x: number, z: number], y: number, radius: number) {
  const rings = 10
  const spokes = 64
  const bossShare = 0.3
  /** how far below the ceiling its face lies, at a share of its reach toward the angle */
  const depth = (share: number, angle: number) => {
    if (share < bossShare) {
      return 0.024 + 0.05 * Math.sqrt(1 - (share / bossShare) ** 2)
    }
    const petal = (share - bossShare) / (1 - bossShare)
    const vein = 0.5 + 0.5 * Math.cos(angle * 16)
    return (0.026 + 0.006 * vein) * (1 - petal ** 1.6)
  }
  /** how far it reaches toward the angle: farthest at the tips of its petals */
  const reach = (angle: number) => radius * (0.8 + 0.2 * Math.abs(Math.cos(angle * 4)) ** 0.6)
  const soup = new TriangleSoup
  const center = soup.add(new Vector3(x, y - depth(0, 0), z), down, [0, 0])
  const grid = Array.from({length: rings}, (_ring, ring) => Array.from({length: spokes}, (_spoke, spoke) => {
    const angle = spoke / spokes * Math.PI * 2
    const share = (ring + 1) / rings
    const distance = share * reach(angle)
    return soup.add(new Vector3(x + Math.cos(angle) * distance, y - depth(share, angle), z + Math.sin(angle) * distance), down, [share, spoke / spokes])
  }))
  for (let spoke = 0; spoke < spokes; spoke++) {
    const next = (spoke + 1) % spokes
    soup.triangle(center, grid[0][spoke], grid[0][next])
    for (let ring = 1; ring < rings; ring++) {
      soup.quad(grid[ring - 1][spoke], grid[ring - 1][next], grid[ring][next], grid[ring][spoke])
    }
  }
  const geometry = soup.toGeometry()
  geometry.deleteAttribute('normal')
  geometry.computeVertexNormals()
  return geometry
}
