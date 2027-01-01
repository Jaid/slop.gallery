import type {PieceRolls} from './rolls.ts'
import type {Node} from 'three/webgpu'

import {vec2} from 'three/tsl'

import {woodProperty} from './woodProperty.ts'

/** How a piece was cut from its log: `flat` through the rings’ flanks, which nests them into cathedrals, `quarter` toward the pith, which draws them straight and dense and shows the rays, or `rift` between both. */
export type Sawing = 'flat' | 'quarter' | 'rift'
/** Where the face of a piece of wood lies in the log it grew in. */
export type Cut = {
  /** how far out from the pith the point grew, in meters */
  growth: Float
  /** how squarely the face cuts the rings there, from −1 to 1, its sign telling which way they rise across it: only a face toward the pith shows the rays */
  quarter: Float
}

type Float = Node<'float'>

/** the lean of the face against the rings in radians, how far it varies from piece to piece and how far off the pith lies in meters */
export const sawings: Record<Sawing, readonly [lean: number, spread: number, pith: number]> = {
  flat: [0.1, 0.4, 0.09],
  rift: [0.8, 0.2, 0.2],
  quarter: [1.42, 0.1, 0.35],
}
/** how wide a plank is, in meters, before its face mirrors into the next one, as if panels wider than a log were glued up from it */
const plank = 0.5

/**
 * How a piece’s face cuts the growth rings, from its own meters along and across its fibers and its own rolls.
 *
 * The log tapers and bows, so a face along the rings runs in and out of them, nesting them into cathedrals.
 */
export function sawnFace(along: Float, across: Float, roll: PieceRolls): Cut {
  const sawing = woodProperty('sawing', 'vec4')
  const lean = sawing.x.add(roll(11).sub(0.5).mul(2).mul(sawing.y)).toVar()
  const side = roll(10).step(0.5).mul(2).sub(1)
  const pith = sawing.z.mul(roll(12).mul(0.8).add(0.6)).toVar()
  const taper = along.mul(0.7).add(roll(7).mul(Math.PI * 2)).sin().mul(0.032)
  const folded = across.div(plank * 2).add(0.25).fract().sub(0.5).abs().mul(-plank * 2).add(plank / 2)
  const depth = pith.mul(lean.cos()).add(taper)
  const lateral = folded.add(side.mul(pith).mul(lean.sin()))
  const growth = vec2(lateral, depth).length().max(1e-4).toVar('woodGrowth')
  return {
    growth,
    quarter: lateral.div(growth),
  }
}
