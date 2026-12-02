import {upperFloorY} from './antechamber.ts'
import {corniceBands, wallFace, wallTop} from './architectureDimensions.ts'
import lobby from './lobby.ts'

const wallX = -lobby.width / 2 + wallFace
const depth = 1.6
const [, corniceTop] = corniceBands
/**
 * The thin balcony along the Lobby’s west attic, level with the upper floor, from the doorway out of the Hallway in the south lunette all the way north to the wall of the closed main entrance.
 * Its slab rests on the top of the west wall, so its fascia reaches down to where the attic begins; stone corbels under it stand on the wall’s cornice.
 * In the museum’s meters; the Lobby’s origin lies on its axis, so its x is the room’s too.
 */
const lobbyBalcony = {
  floorY: upperFloorY,
  /** the face of the west attic it runs along */
  wallX,
  depth,
  /** the open edge toward the hall */
  edgeX: wallX + depth,
  /** the face of the north wall, and the plane between the Lobby and the Hallway, through whose doorway its slab runs on to meet the Hallway’s floor */
  northZ: lobby.northZ + wallFace,
  southZ: lobby.southZ,
  /** how deep its slab is under its floor: down to the top of the wall below */
  thickness: upperFloorY - wallTop,
  /** the bronze railing along its open edge: the heights of its handrail and of the rail along its foot, how far it stands in from the edge, and the balusters between both rails, how far apart and how thick */
  railing: {
    height: 1,
    footHeight: 0.08,
    inset: 0.1,
    baluster: {
      spacing: 0.13,
      radius: 0.011,
    },
  },
  /** the doorway from the Hallway through the south lunette: its middle, width and height over the floor */
  door: {
    x: -7,
    width: 1,
    height: 2.3,
  },
  /** the stone casing round the doorway on the Lobby’s side: how wide it is and how far it stands out of the lunette */
  casing: {
    width: 0.1,
    depth: 0.05,
  },
  /** the corbels under the slab, standing on the cornice of the wall below: how far apart, how wide and how far they reach out of the wall’s face */
  corbels: {
    spacing: 2,
    width: 0.22,
    reach: 0.9,
    /** the top of the cornice’s upper band, which they stand on */
    bottom: wallTop - 0.3 - corniceTop.drop + corniceTop.height / 2,
  },
} as const

/** The floor height on the balcony at the point of the floor plan, or undefined beside it. */
export function lobbyBalconyFloor(x: number, z: number) {
  const {edgeX, floorY, northZ, southZ} = lobbyBalcony
  if (x >= wallX - 1e-6 && x <= edgeX + 1e-6 && z >= northZ - 1e-6 && z <= southZ + 1e-6) {
    return floorY
  }
}

export default lobbyBalcony
