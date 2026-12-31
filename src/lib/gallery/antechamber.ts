import type {FloorRectangle} from './floors.ts'
import type {StairBlock} from './stairs/StairFlight.ts'

import {floorThickness, onFloorRectangle} from './floors.ts'
import lobby from './lobby.ts'
import lowerGallery from './lowerGallery.ts'
import StairFlight from './stairs/StairFlight.ts'

export const antechamberSize = [8, 8] as const
export const antechamberZ = lobby.southZ + antechamberSize[1] / 2
const hallSide = 6
const hallX = (antechamberSize[0] + hallSide) / 2
/**
 * The two lantern halls off the dome’s side walls, each through an arch in the middle of the wall they share with it.
 * The lunar hall in the east leads down to Moonfall, through a doorway in the middle of its east wall, in line with both arches; the solar hall in the west leads up toward a floor above, through a doorway in the middle of its south wall.
 * A line from the Lobby through its doorway and the lunar hall’s arch runs too far askew to pass the doorway beyond.
 */
export const stairHalls = {
  west: {
    center: [-hallX, antechamberZ],
    size: [hallSide, hallSide],
  },
  east: {
    center: [hallX, antechamberZ],
    size: [hallSide, hallSide],
  },
} as const satisfies Record<string, FloorRectangle>
/** the radius of the dial let into the floor in the middle of either hall, a sun in the solar one and a moon in the lunar one */
export const antechamberDialRadius = 1.36
/** how high the flat ceilings of the halls hang, their walls stopping 30 cm short of them */
export const stairHallHeight = 4.6
/** how thick the slab of either hall’s ceiling is, around its height */
export const stairHallCeilingThickness = 0.18
/** the arch from the dome into either hall, which the flight up is as wide as */
export const antechamberArch = {
  width: 2.8,
  height: 3.5,
} as const

/** how many risers of the Antechamber’s stairs span the 8 m down to Moonfall */
export const antechamberRiserCount = 40
/** how high each riser of the Antechamber’s stairs is, down to Moonfall as well as up: 20 cm */
export const antechamberRiser = -lowerGallery.floorY / antechamberRiserCount
/** how deep each tread of the Antechamber’s stairs is, down to Moonfall as well as up */
export const antechamberTread = 0.4
/** how many risers climb to the floor above, the Lobby balcony’s and the Hallway’s upper story: 31, the fewest that raise its slab clear of the ground floor’s ceilings, whose slabs reach 5.87 m */
export const upperStoryRiserCount = 31
/** how many of them the flight out of the solar hall climbs, to a landing a riser short of halfway up */
const riseCount = 15
const [riseX, hallZ] = stairHalls.west.center
const riseFootZ = hallZ + hallSide / 2
/** how deep the landing at the flight’s head is: a tread for every riser fewer than the Hallway’s flight beside it climbs the rest of the way up from its landing, so it reaches just as far south */
const headLanding = (upperStoryRiserCount - 2 * riseCount) * antechamberTread
const riseHeadZ = riseFootZ + headLanding + riseCount * antechamberTread
/**
 * The flight climbing south out of the solar hall, through the doorway in the middle of its south wall, to a landing a riser short of halfway up to the Hallway’s upper floor, its last tread a landing in front of the Hallway’s arch.
 * Built, like every flight, down from its head to its foot.
 */
export const antechamberStairs = new StairFlight('up', [riseX, riseCount * antechamberRiser, riseHeadZ], [riseX, 0, riseFootZ], antechamberArch.width, riseCount, headLanding, 0, 'antechamber')
/**
 * The flight’s blocks as they stand on the ground: none reaches below the underside of the ground floor’s slab.
 * The lowest, a tread level with the hall’s floor, is no thicker than the slab.
 */
export const antechamberStairBlocks: ReadonlyArray<StairBlock> = antechamberStairs.blocks.map(block => {
  const bottom = Math.max(block.position[1] - block.size[1] / 2, -floorThickness)
  return {
    ...block,
    position: [block.position[0], (bottom + block.top) / 2, block.position[2]],
    size: [block.size[0], block.top - bottom, block.size[2]],
  }
})
/** how far the walls along the flight reach under its grade: down to the underside of the ground floor’s slab at its foot, and from there on still under every tread, each a riser lower than the grade at its back */
export const antechamberStairWallDepth = floorThickness
/** The floor height under the point in one of the halls, which lie outside the dome’s floor plan, or undefined elsewhere. */
export function stairHallFloor(x: number, z: number) {
  return Object.values(stairHalls).some(hall => onFloorRectangle(hall, x, z)) ? 0 : undefined
}
