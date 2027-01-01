import type {StonePart} from './ashlar.ts'
import type {Node} from 'three/webgpu'

import {float, positionWorld, vec2} from 'three/tsl'

import {corniceBands} from '#src/lib/gallery/architectureDimensions.ts'
import walls from '#src/rooms/lobby/walls.ts'

import bead from '../bead.ts'
import {insideBy} from '../filters.ts'
import {bandBy} from '../walls/localWallPlane.ts'

/** the lower and upper edge of the field between the dado and the frieze, in meters. Its middle is where the pictures’ middles hang. */
export const [sill, lintel] = [0.88, 4.52]
/** the height of the Lobby’s walls their cornices hang from */
const {height} = walls.west
/** the underside of the cornice and its top, above which the walls go on for a hand’s breadth on three sides and up to the vault in the north */
export const [corniceFoot, corniceTop] = [height - corniceBands[0].drop - corniceBands[0].height / 2, height - corniceBands[1].drop + corniceBands[1].height / 2]
/** a height hidden behind the cornice, where one order can end and another begin */
export const behindCornice = (corniceFoot + corniceTop) / 2

/** The setting of the field: a dado and a frieze around it with two brass wires along its edges, and a single one along the baseboard and the plinths of the doors. */
export function setting(part: StonePart) {
  const rise = positionWorld.y
  // The height doesn’t change at all across a level face, like the underside of the cornice.
  const dy = rise.fwidth().mul(1.37).max(0.00001).toVar()
  const edge = rise.sub((sill + lintel) / 2).abs().sub((lintel - sill) / 2).toVar()
  const wires = part === 'trim' ? [[rise.sub(0.175), 0.009]] as const : [[edge.sub(0.044), 0.011], [edge.sub(0.076), 0.0045]] as const
  return {
    /** Where the dado and the frieze go. The frieze ends behind the cornice, so the field continues above it on the north lunette. */
    surround: part === 'trim' ? float(1) : insideBy(edge.negate(), dy).mul(insideBy(rise.sub(behindCornice), dy)),
    /** how much of a pixel the wires cover, each `extra` meters wider on both sides */
    inlay: (extra = 0): Node<'float'> => wires.map(([distance, radius]) => bandBy(distance, radius + extra, dy)).reduce((sum, wire) => sum.add(wire)),
    /** how the wires tilt the wall, as rods drawn half round that stand `proud` of it by that share of their radius */
    wireSlope: (proud: number) => {
      const outward = part === 'trim' ? float(1) : rise.sub((sill + lintel) / 2).sign()
      const tilt = wires.map(([distance, radius]): Node<'float'> => bead(distance, dy, 0, radius).rise.mul(radius * proud)).reduce((sum, wire) => sum.add(wire))
      return vec2(0, tilt.mul(outward))
    },
  }
}
