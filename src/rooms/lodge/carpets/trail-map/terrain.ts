import type {Point} from '../lib/SquaredPaper.ts'

/** how far the carpet reaches from its middle at most, in meters */
export const extent = [2, 1.5] as const
/** how far apart the terrain is measured */
export const grid = 1 / 64

/** how high each layer of felted wool lies on the one below it, and the lowest on the boards, in meters */
const step = 0.0032
const base = 0.007
/** The height of a layer’s face over the boards. */
export const layerHeight = (layer: number) => base + layer * step

const {exp, max, min, sin, sqrt} = Math
/** a rise or a dip, oval and turned */
type Landform = {
  angle: number
  at: Point
  height: number
  reach: Point
}
const mountains: ReadonlyArray<Landform> = [
  // the summit, its shoulder and the spur that runs down toward the sofa
  {
    at: [0.72, 0.22],
    height: 5,
    reach: [0.44, 0.3],
    angle: 0.5,
  },
  {
    at: [1.12, -0.32],
    height: 2.5,
    reach: [0.36, 0.3],
    angle: -0.4,
  },
  {
    at: [0.34, -0.4],
    height: 1.5,
    reach: [0.2, 0.34],
    angle: 0.3,
  },
  // the lower range across the lake
  {
    at: [-1, 0.72],
    height: 3.5,
    reach: [0.5, 0.22],
    angle: 0.3,
  },
  {
    at: [-1.32, -0.5],
    height: 1.3,
    reach: [0.22, 0.3],
    angle: 0,
  },
]
const lake: Landform = {
  at: [-0.58, 0.04],
  height: 1,
  reach: [0.4, 0.25],
  angle: -0.32,
}
/** the stream from the lake down to the carpet’s edge, winding round the spurs */
const stream: ReadonlyArray<Point> = Array.from({length: 25}, (_, index) => {
  const way = index / 24
  return [-0.66 - way * 0.2 + 0.11 * Math.sin(way * 9.5 + 0.5) * min(1, way * 4), -0.08 - way * 1.4]
})
const bulge = ({angle, at, reach}: Landform, x: number, z: number) => {
  const [cos, sine] = [Math.cos(angle), Math.sin(angle)]
  const [dx, dz] = [x - at[0], z - at[1]]
  return exp(-(((dx * cos + dz * sine) / reach[0]) ** 2) - ((dz * cos - dx * sine) / reach[1]) ** 2)
}
/** The distance to a path of straight pieces. */
export function pathDistance(path: ReadonlyArray<Point>, x: number, z: number) {
  let nearest = Infinity
  for (let index = 1; index < path.length; index++) {
    const ax = path[index - 1][0]
    const az = path[index - 1][1]
    const dx = path[index][0] - ax
    const dz = path[index][1] - az
    const share = min(1, max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    nearest = min(nearest, (x - ax - dx * share) ** 2 + (z - az - dz * share) ** 2)
  }
  return sqrt(nearest)
}

/** The land at a place: how high it rises, in layers, and how deep under water it lies, over 0 where there is any. */
export function terrainAt(x: number, z: number) {
  // No contour runs straight, as all of space is bent a little.
  const bentX = x + 0.055 * sin(z * 3.4 + 1.1) + 0.026 * sin(z * 8.3 + x * 2.6) + 0.012 * sin(z * 17 - x * 7)
  const bentZ = z + 0.05 * sin(x * 2.9 + 0.4) + 0.028 * sin(x * 7.1 - z * 3.2) + 0.012 * sin(x * 15 + z * 9)
  // Steep at the shore of the carpet, then level.
  const shore = 1 - (Math.abs(bentX) / 1.86) ** 3.4 - (Math.abs(bentZ) / 1.36) ** 3.4
  const roll = 0.22 * sin(bentX * 4.1 + 1) * sin(bentZ * 5.3 + 2) + 0.12 * sin(bentX * 9.7) * sin(bentZ * 8.9 + 1)
  const land = min(1.42, shore * 8) + mountains.reduce((sum, mountain) => sum + mountain.height * bulge(mountain, bentX, bentZ), 0) * min(1, max(0, shore * 3)) + roll * min(1, max(0, shore * 4))
  // The stream stays shallow and broadens toward the edge of the map.
  const channel = bentZ > 0.1 ? 0 : exp(-((pathDistance(stream, bentX, bentZ) / (0.046 - bentZ * 0.012)) ** 2))
  const water = max(bulge(lake, bentX, bentZ) - 0.38, (channel - 0.4) * 0.14)
  return {
    // Under water, the land falls below the first layer, but never through the floor.
    elevation: water > 0 ? min(land, max(0.2, 0.995 - water * 3)) : min(land, land > 1 ? max(1.02, land) : land),
    water,
  }
}
export const elevationAt = (x: number, z: number) => terrainAt(x, z).elevation

/** The land measured at every corner of a grid, row by row from −x and −z. */
export type Survey = {
  columns: number
  elevation: Float32Array
  rows: number
  water: Float32Array
}
let surveyed: Survey | undefined
/** The survey both the felt is cut and the water dyed by, made once. */
export function survey(): Survey {
  if (surveyed) {
    return surveyed
  }
  const columns = Math.round(extent[0] * 2 / grid) + 1
  const rows = Math.round(extent[1] * 2 / grid) + 1
  const elevation = new Float32Array(columns * rows)
  const water = new Float32Array(columns * rows)
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const land = terrainAt(column * grid - extent[0], row * grid - extent[1])
      elevation[row * columns + column] = land.elevation
      water[row * columns + column] = land.water
    }
  }
  surveyed = {
    columns,
    elevation,
    rows,
    water,
  }
  return surveyed
}
