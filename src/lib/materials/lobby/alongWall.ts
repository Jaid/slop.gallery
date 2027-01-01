import type {Node} from 'three/webgpu'

import {float, normalWorldGeometry, positionWorld, select} from 'three/tsl'

import {midpoints} from './rhythm.ts'

type Float = Node<'float'>
type Places = ReadonlyArray<number>
type Walls = Record<'long' | 'north' | 'south', Places>

/** The value of the stretch a point lies in, of stretches that `ends` divide. */
const stretch = (at: Float, values: Places, ends: Places): Float => values.slice(1).reduce((found: Float, value, index) => select(at.greaterThan(ends[index]), value, found), float(values[0]))

/** Where a point lies along its wall, measured like the places in `rhythm.ts`. */
export default function alongWall() {
  const n = normalWorldGeometry
  const isLong = n.x.abs().greaterThan(0.5)
  const isNorth = n.z.greaterThan(0.5)
  const at = select(isLong, positionWorld.z, positionWorld.x).toVar()
  const choose = (find: (places: Places) => Float, {long, north, south}: Walls) => select(isLong, find(long), select(isNorth, find(north), find(south))).toVar()
  return {
    at,
    /** 1 where that runs to the right as one faces the wall, −1 where it runs to the left */
    flow: select(isLong, n.x.negate(), n.z),
    isLong,
    isNorth,
    /** a small positive number of its own for every wall, for hashes */
    side: n.x.add(n.z.mul(2)).round().add(3),
    /** the nearest of some places */
    nearest: (places: Walls) => choose(list => stretch(at, list, midpoints(list)), places),
    /** the middle between the two places a point lies between */
    between: (places: Walls) => choose(list => stretch(at, midpoints(list), list.slice(1, -1)), places),
  }
}
