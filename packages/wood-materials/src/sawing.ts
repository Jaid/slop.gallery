import type {Node} from 'three/webgpu'

import {feature} from 'material-graph-kit'
import {float, uint, vec2} from 'three/tsl'

import {lineNoise, lineStream} from './lineNoise.ts'
import {woodProperty} from './woodGraph.ts'

/** How a piece was cut from its log: `flat` through the rings’ flanks, which nests them into cathedrals, `quarter` toward the pith, which draws them straight and dense and shows the rays, or `rift` between both. */
export type Sawing = 'flat' | 'quarter' | 'rift'

type Float = Node<'float'>

/** the lean of the face against the rings in radians, how far it varies from piece to piece, how far off the pith lies in meters and how much denser than the timber’s plain figure its rings lie */
export const sawings: Record<Sawing, readonly [lean: number, spread: number, pith: number, density: number]> = {
  flat: [0.1, 0.35, 0.075, 4.5],
  rift: [0.8, 0.2, 0.2, 4.5],
  quarter: [1.42, 0.1, 0.35, 4.5],
}

/**
 * How a piece’s face cuts the growth rings, from `u` and `v`, its own meters along and across from its middle, and `random`, its own streams of chance: `growth`, how far out from the pith the point grew, and `rays`, how squarely it cuts the rings there, from 0 to 1, as only a face toward the pith shows the rays.
 *
 * The log tapers and its pith wanders, so a face along the rings runs in and out of them, nesting them into cathedrals. Pieces with their `sawing` left at 0 keep `across`, the timber’s plain, straight figure.
 */
export function sawnFace(u: Float, v: Float, across: Float, random: (stream: number) => Float) {
  const sawing = woodProperty('sawing', 'vec4')
  const face = feature<'vec2'>(sawing.w, () => {
    const lean = sawing.x.add(random(11).sub(0.5).mul(2).mul(sawing.y)).toVar()
    const side = random(10).lessThan(0.5).select(float(1), float(-1))
    const pith = sawing.z.mul(random(12).mul(0.8).add(0.6)).toVar()
    const taper = random(7).sub(0.5).sign().mul(0.014)
    const stream = lineStream(random(6)).toVar()
    const line = (index: number, x: Float) => lineNoise(x, stream.add(uint(index * 1_000_003)))
    const wander = line(0, u.mul(0.9)).mul(0.02).add(line(1, u.mul(3.5)).mul(0.004))
    const sway = line(2, u.mul(0.7)).mul(0.014)
    const depth = pith.mul(lean.cos()).add(u.mul(taper)).add(wander)
    const lateral = v.add(sway).add(side.mul(pith).mul(lean.sin()))
    const radius = vec2(lateral, depth).length().max(1e-4).toVar()
    // Good and lean years lay the rings wide and close, in runs of a few.
    const years = line(3, radius.mul(48)).mul(0.0085).add(line(4, radius.mul(140)).mul(0.0016))
    return vec2(radius.add(years).mul(sawing.w), lateral.div(radius).pow2())
  }, vec2(across, 1)).toVar('sawnFace')
  return {
    growth: face.x,
    rays: face.y,
  }
}
