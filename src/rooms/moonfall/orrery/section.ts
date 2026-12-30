import type {RoomWall} from '#src/rooms/base/Room.ts'

import {baseboardBandFront, baseboardCapFront, defaultBaseboardHeight, wallFace} from '#src/lib/gallery/architectureDimensions.ts'

/** All lengths in meters. The fillets are let into the metal rather than glued on; the inlay locations are measured up from the floor or out from the opening. */
export type Section = {
  bands: {
    base: Fillets
    crown: Fillets
    jamb: Fillets
    lamp: Fillets
  }
  base: NonNullable<RoomWall['baseboardSection']>
  crown: ReadonlyArray<readonly [front: number, y: number]>
}
type Fillets = ReadonlyArray<readonly [at: number, width: number]>

/** Twin brass lines like the edges of the great circle, with a heavy rolled cap. */
export default {
  base: [
    [baseboardBandFront, 0],
    [baseboardBandFront, 0.04],
    [0.211, 0.055],
    [0.211, 0.17],
    [0.19, 0.177],
    [0.19, 0.194],
    [0.224, 0.194],
    [0.243, 0.202],
    [baseboardCapFront, 0.218],
    [0.246, 0.235],
    [0.23, 0.246],
    [0.21, defaultBaseboardHeight],
    [wallFace, defaultBaseboardHeight],
  ],
  crown: [
    [wallFace, 6.32],
    [0.182, 6.32],
    [0.21, 6.336],
    [0.218, 6.358],
    [0.21, 6.381],
    [0.178, 6.4],
    [0.252, 6.4],
    [0.266, 6.418],
    [0.266, 6.518],
    [0.285, 6.518],
    [0.31, 6.527],
    [0.325, 6.55],
    [0.325, 6.572],
    [0.305, 6.593],
    [wallFace, 6.593],
  ],
  bands: {
    base: [[0.088, 0.008], [0.133, 0.019]],
    crown: [[6.449, 0.018], [6.491, 0.009]],
    lamp: [[0.058, 0.012]],
    jamb: [[0.033, 0.007], [0.062, 0.016], [0.141, 0.009]],
  },
} satisfies Section
