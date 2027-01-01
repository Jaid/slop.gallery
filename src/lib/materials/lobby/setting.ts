import type {StonePart} from './ashlar.ts'
import type {Node} from 'three/webgpu'

import {float, positionWorld} from 'three/tsl'

import {corniceBands} from '#src/lib/gallery/architectureDimensions.ts'
import walls from '#src/rooms/lobby/walls.ts'

import {insideBy} from '../filters.ts'
import {bandBy} from '../walls/localWallPlane.ts'

/** the lower and the upper edge of the pale field between the dado and the frieze, in meters */
export const [sill, lintel] = [0.88, 4.52]
const {height} = walls.west
const [lower, upper] = corniceBands
/** a height hidden behind the middle of the cornice */
const behindCornice = height - (lower.drop + lower.height / 2 + upper.drop - upper.height / 2) / 2

/** What the slabs are set in: a dado and a frieze of dark verde antico with two brass wires along their edges, and a single wire along the baseboard and the plinths of the doors, which are all of the dark stone. */
export default function setting(part: StonePart) {
  const rise = positionWorld.y
  // The height doesn’t change at all across a level face, like the underside of the cornice.
  const dy = rise.fwidth().mul(1.37).max(0.00001).toVar()
  if (part === 'trim') {
    return {
      surround: float(1),
      inlay: (extra = 0): Node<'float'> => bandBy(rise.sub(0.175), 0.009 + extra, dy),
    }
  }
  const edge = rise.sub((sill + lintel) / 2).abs().sub((lintel - sill) / 2).toVar()
  return {
    /** Where the dark stone is. The frieze ends behind the cornice, so the field goes on above it on the north lunette. */
    surround: insideBy(edge.negate(), dy).mul(insideBy(rise.sub(behindCornice), dy)),
    /** how much of a pixel the wires cover, each `extra` meters wider on both sides */
    inlay: (extra = 0): Node<'float'> => bandBy(edge.sub(0.044), 0.011 + extra, dy).add(bandBy(edge.sub(0.076), 0.0045 + extra, dy)),
  }
}
