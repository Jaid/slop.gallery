import hsl from 'okhsl'
import {color, float, Fn, If, mix, mx_cell_noise_float, mx_noise_float, mx_worley_noise_vec2, select, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {wallPlane} from './wallPlane.ts'

/** Hand-glazed fish scales. Iron-green glaze collects inside the turned lip; fine crazing runs through the glass but stops at the grout. */
export default class CeladonMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.25})
    const {p, pixel: footprint} = wallPlane()
    const radius = 0.13
    const band = p.y.div(radius)
    const row = band.floor().add(1)
    const offset = row.mul(0.5).fract()
    const column = p.x.div(2 * radius).sub(offset).round()
    const x = p.x.sub(column.add(offset).mul(2 * radius))
    const y = band.fract().sub(1).mul(radius)
    const arc = vec2(x, y).length().sub(radius)
    // Above a cusp, the next row’s descending tip can be closer than this row’s arc. Include it so the grout doesn’t break across courses.
    const next = vec2(x.abs().sub(radius), y.sub(radius)).length().sub(radius)
    const edge = arc.abs().min(next)
    const inScale = insideBy(float(0.0017).sub(edge), footprint)
    const upper = arc.lessThan(0)
    // Centers indexed in half-tile widths so each scale keeps one firing color across both bands it spans.
    const id = vec2(column.add(offset).mul(2).add(select(upper, float(0), x.sign())), select(upper, row, row.sub(1)))
    const firing = mx_cell_noise_float(id)
    const ripple = mx_noise_float(p.mul(28))
    const shoulder = edge.smoothstep(0.0015, 0.008)
    const pool = edge.sub(0.013).abs().smoothstep(0, 0.011).oneMinus()
    const crackDetail = visibleDetail(footprint, 0.0035)
    const hairline = Fn(() => {
      const line = float(0).toVar()
      If(crackDetail.greaterThan(0), () => {
        const cells = mx_worley_noise_vec2(p.mul(70).add(ripple.mul(0.26)))
        line.assign(cells.y.sub(cells.x).smoothstep(0.012, 0.065).oneMinus().mul(crackDetail))
      })
      return line
    })()
    const glaze = mix(color(hsl.integer(174, 44, 48)), color(hsl.integer(157, 38, 75)), firing.mul(0.8).add(ripple.mul(0.08)).add(0.1))
    const fired = glaze.mul(pool.mul(-0.22).add(shoulder.oneMinus().mul(0.2)).add(1)).mul(hairline.mul(-0.22).add(1))
    this.colorNode = mix(color(hsl.integer(83, 13, 59)), fired, inScale)
    this.roughnessNode = mix(float(0.91), ripple.mul(0.04).add(0.24), inScale)
    this.normalNode = heightNormal(shoulder.mul(0.0028).sub(pool.mul(0.0005)).add(ripple.mul(0.00032).mul(inScale)))
  }
}
