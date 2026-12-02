import type {Node} from 'three/webgpu'

import {hash, int} from 'three/tsl'

/** A stable roll in [0, 1) for a signed grid address and an independent stream. */
export const cellRoll = (cell: Node<'vec2'>, stream: number) => hash(int(cell.x).mul(8191).add(int(cell.y)).add(100_000_007 + stream * 104_729).toUint())
