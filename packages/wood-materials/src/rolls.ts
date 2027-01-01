import type {Node} from 'three/webgpu'

import {hash, uint} from 'three/tsl'

/** Independent streams of chance of one piece of wood, each a value from 0 to 1 of its own. */
export type PieceRolls = (stream: number) => Node<'float'>

/** The streams of the piece numbered `id`. They add up as integers, as floats stop holding every whole number at 2²⁴. */
export const rollsOf = (id: Node<'uint'>): PieceRolls => stream => hash(id.add(uint(stream * 1_048_573)))
