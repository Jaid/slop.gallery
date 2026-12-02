import type {Lamp} from '../base/Room.ts'

import hsl from 'okhsl'

import {antechamberLanding} from '#src/lib/gallery/antechamber.ts'
import {hallway, hallwayStairs} from '#src/lib/gallery/hallway.ts'

const [x, y, z] = hallway.origin
const at = (worldX: number, floor: number, worldZ: number, strength = 21): Lamp => ({
  position: [worldX - x, floor - y + hallway.height - 0.33, worldZ - z],
  tint: hsl.integer(77, 51, 92),
  strength,
  range: 8.5,
})

export default {
  landing: at(antechamberLanding.center[0], antechamberLanding.floorY, antechamberLanding.center[1], 13),
  stair_head: at(hallwayStairs.start[0] + 1.6, y, antechamberLanding.center[1], 19),
  elbow: at(x, y, hallway.deck.elbow - 1),
  north: at(x, y, hallway.deck.north + 3.8),
} satisfies Record<string, Lamp>
