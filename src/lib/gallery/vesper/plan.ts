import {Box3, Vector3} from 'three/webgpu'

import vesperCeiling from '../vesperCeiling.ts'

export type Size = readonly [x: number, z: number]

/** the glasshouse over the middle of the Vesper: half its length and width in plan and the height its glass springs from */
export const arcade: {
  half: Size
  sill: number
} = {
  half: [3.2, 9.6],
  sill: 7.05,
}

/** What the glass fills, or with `mirrored` its reflection in the floor, in the world. Visibility uses the same plan as the glass, without pulling the mesh builders into the world chunk. */
export function glassBox([x, z]: Size, mirrored: boolean) {
  const {half: [u, v], sill} = arcade
  return new Box3(
    new Vector3(x - u, mirrored ? -vesperCeiling.ridgeY : sill, z - v),
    new Vector3(x + u, mirrored ? -sill : vesperCeiling.ridgeY, z + v),
  )
}
