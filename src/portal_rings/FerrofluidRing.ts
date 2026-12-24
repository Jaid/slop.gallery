import type {Field} from './base/Halo.ts'
import type {Node} from 'three/webgpu'

import {abs, cos, mix, sin, smoothstep, step, vec3} from 'three/tsl'

import Halo from './base/Halo.ts'
import {bell, repeat} from './lib/ringNodes.ts'

/** rings of spikes from the outermost, behind the others, to the innermost in front */
const rows = [[34, 1.02, 0.44], [28, 0.88, 0.38], [22, 0.74, 0.29]] as const

export default class FerrofluidRing extends Halo {
  readonly description = 'Liquid metal bristles into needles under a turning magnet. Oily rainbows slide over every spike before the ring melts flat again.'
  readonly id = 'ferrofluid'
  readonly title = 'Ferrofluid'

  protected draw({angle, r, rim, swirl, t}: Field) {
    const magnet = smoothstep(0.02, 0.3, t).mul(smoothstep(0.98, 0.72, t))
    let light: Node<'vec3'> = vec3(0)
    for (const [index, [count, root, reach]] of rows.entries()) {
      const pull = cos(angle.sub(t.mul(6.5)).mul(3).add(index * 0.7)).mul(0.5).add(0.5)
      const shiver = sin(angle.mul(11).add(t.mul(31)).add(index)).mul(0.07)
      const height = magnet.mul(pull.pow(1.4).mul(0.76).add(0.2).add(shiver.mul(pull))).mul(reach).add(0.012)
      const x = repeat(angle.add(index * 0.083).add(sin(t.mul(9).add(index)).mul(0.03)), count).mul(count / Math.PI)
      const up = r.sub(root).div(height)
      // A cusp, the way the surface climbs a field line, standing on a band of flat metal.
      const width = up.clamp(0, 1).oneMinus().pow(2.1).mul(0.97).add(0.03)
      const cover = smoothstep(width, width.mul(0.82), abs(x)).max(step(up, 0)).mul(step(up, 1)).mul(smoothstep(root - 0.16, root - 0.13, r))
      const side = x.div(width).clamp(-1, 1)
      const film = cos(vec3(0, 2.1, 4.2).add(side.mul(2.6)).add(up.clamp(-1, 1).mul(3.4)).add(angle.mul(2)).sub(t.mul(7))).mul(0.5).add(0.5)
      const key = bell(side.add(0.36), 0.105).mul(smoothstep(-0.8, 0.25, up))
      const fill = bell(side.sub(0.62), 0.11).mul(0.7)
      const band = bell(r.sub(root - 0.075).add(cos(x.mul(Math.PI)).mul(0.014)), 0.009).mul(smoothstep(0.3, -0.1, up))
      const grazing = smoothstep(0.55, 1, abs(side)).mul(smoothstep(-0.2, 0.1, up))
      const metal = rim.mul(key.mul(0.95).add(band.mul(0.62))).add(swirl.mul(fill.mul(0.95).add(0.012))).add(film.mul(film).mul(grazing.mul(1.5).add(0.09)))
      light = mix(light, metal, cover).add(vec3(2.4, 2.3, 2.1).mul(bell(up.sub(0.97), 0.03).mul(bell(x, 0.05)).mul(pull)))
    }
    return light
  }
}
