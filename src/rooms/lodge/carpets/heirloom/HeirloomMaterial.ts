import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {float, mix, vec2, vec3} from 'three/tsl'

import {visibleDetail} from '#src/lib/materials/filters.ts'

import ClothMaterial from '../base/ClothMaterial.ts'
import Chart from '../lib/Chart.ts'
import Spool from '../lib/Spool.ts'
import {cell, columns, dyeAt, rows} from './drawing.ts'

/** how far apart the warps lie along z, and the wefts that hide them along x, in meters */
const warp = 0.005
const weft = 0.003

export const fringe = {
  length: 0.085,
  spacing: 0.016,
}

/**
 * Old tapestry-woven wool. The warp runs the length of the carpet, along x, and every weft across it.
 *
 * The dye comes from a quarter of the weaver’s chart, a texel per square. The yarn’s own variation never mirrors with it: it comes from a tile of noise read at several scales.
 */
export default class HeirloomMaterial extends ClothMaterial {
  constructor() {
    super('Heirloom kilim')
    const {pixel, place} = this
    const spool = new Spool('heirloom')
    this.own(spool.map)
    const chart = new Chart({
      cell,
      columns,
      dye: dyeAt,
      name: 'Heirloom kilim',
      quartered: true,
      rows,
    })
    this.own(chart.map)
    // Wefts are never beaten down quite straight.
    const bow = spool.readBroad(place, 2.3, 1.4).toVar('kilimBow')
    const wander = spool.readBroad(place, 21, 13).toVar('kilimWander')
    const fiber = spool.read(place, 410, 530).toVar('kilimFiber')
    const thread = place.add(bow.xy.mul(0.018)).add(wander.xy.mul(0.006)).toVar('kilimThread')
    const dye = chart.read(thread.add(fiber.xy.mul(0.0022)), place, 0.3).rgb
    // Every dye lot took a little differently and faded in its own way, in bands across the warp.
    const lot = spool.readBroad(thread, 7, 0.35).toVar('kilimLot')
    const skein = spool.readBroad(thread, 34, 1.1).toVar('kilimSkein')
    const streak = spool.read(thread, 330, 9).toVar('kilimStreak')
    const clump = spool.read(thread, 60, 85).toVar('kilimClump')
    const abrash = lot.r.mul(0.34).add(skein.r.mul(0.22)).add(streak.r.mul(0.3)).add(clump.r.mul(0.16)).add(1)
    const warmth = vec3(1).add(vec3(0.05, 0.22, 0.3).mul(lot.g.add(skein.g.mul(0.6))))
    // Feet have worn a path in front of the sofa down to paler, flattened wool.
    const path = place.y.add(0.35).abs().smoothstep(0.1, 0.75).oneMinus().mul(place.x.abs().smoothstep(0.7, 1.7).oneMinus())
    const worn = path.mul(0.45).add(bow.z.mul(0.3)).add(skein.b.mul(0.6)).add(streak.g.mul(0.6)).add(clump.g.mul(0.5)).smoothstep(0.12, 0.9).toVar('kilimWorn')
    const faded = mix(dye.mul(warmth), vec3(0.3, 0.2, 0.13), worn.mul(0.2))
    // Each weft rides over one warp and dives under the next, half a turn apart in neighboring rows.
    const ribs = thread.y.div(warp).toVar('kilimRibs')
    const passes = thread.x.div(weft).add(ribs.floor().mul(0.5)).add(fiber.z.mul(0.25)).mul(Math.PI * 2).toVar('kilimPasses')
    const close = visibleDetail(pixel, warp * 1.6).toVar('kilimClose')
    const finest = visibleDetail(pixel, weft * 1.6).toVar('kilimFinest')
    const turn = ribs.mul(Math.PI * 2)
    const rib = turn.cos().negate()
    const pass = passes.cos()
    const relief: Node<'float'> = rib.mul(0.13).mul(close).add(pass.mul(0.12).mul(finest)).add(fiber.w.mul(0.34))
    const color = faded.mul(abrash).mul(relief.mul(worn.mul(-0.4).add(1)).add(1))
    const slope = vec2(passes.sin().mul(0.2).mul(finest), turn.sin().negate().mul(0.26).mul(close)).add(clump.xy.mul(0.2)).add(fiber.xy.mul(0.3)).add(wander.xy.mul(0.07))
    this.weave({
      color,
      fuzz: 0.55,
      slope,
    }, {
      color: hsl.integer(84, 40, 78),
      spacing: fringe.spacing,
    })
    this.roughnessNode = float(0.96).sub(worn.mul(0.08))
  }
}
