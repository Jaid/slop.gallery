import type {Node} from 'three/webgpu'

import {vec3} from 'three/tsl'

import {cellNoiseVec3} from '../../../lib/cellNoiseVec3.ts'
import {wrapCell} from '../../../lib/wrapCell.ts'

/** Three random numbers for an integer cell of a lattice that repeats after `period` cells, so identities survive the seam. */
export const cellHash = (cell: Node<'vec2'>, period: Node<'vec2'>, seed: Node<'float'> | number = 0) => cellNoiseVec3(vec3(wrapCell(cell, period).add(0.5), typeof seed === 'number' ? seed + 0.5 : seed.add(0.5)))
