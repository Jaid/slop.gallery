import type {Field} from './base/Halo.ts'
import type {Node} from 'three/webgpu'

import {abs, atan, cos, floor, fract, hash, mix, sin, smoothstep, step, vec2, vec3} from 'three/tsl'

import Halo from './base/Halo.ts'
import {bell, thread, turn} from './lib/ringNodes.ts'

/** each orbit’s tilt on the screen, how far it opens toward the viewer, its radius, how many collectors fill a lane and how fast they circle */
const orbits = [[0.34, 0.46, 1.2, 46, 1.3], [-0.78, 0.52, 1.07, 41, -1.6], [1.46, 0.44, 0.93, 36, 2.1]] as const
const lanes = 4
const breadth = 0.064

export default class DysonRing extends Halo {
  readonly description = 'Hundreds of solar collectors swing into three tilted orbits and wall in the portal. Orders ripple through the swarm, and every mirror turns and flashes as it catches the light.'
  readonly id = 'dyson'
  readonly title = 'Dyson'

  protected draw({p, r, rim, swirl, t}: Field) {
    let light: Node<'vec3'> = vec3(0)
    for (const [index, [tilt, lean, radius, count, speed]] of orbits.entries()) {
      const sway = sin(t.mul(4).add(index * 2)).mul(0.12).add(tilt)
      const open = sin(t.mul(3).add(index)).mul(0.06).add(lean)
      const q = vec2(p.dot(vec2(cos(sway), sin(sway))), p.dot(vec2(sin(sway).negate(), cos(sway))).div(open))
      const across = q.length().sub(radius).div(breadth).add(lanes / 2)
      const lane = floor(across)
      const round = atan(q.y, q.x)
      const course = fract(round.sub(t.mul(speed).mul(lane.mul(0.07).add(1))).div(turn)).mul(count)
      const seed = hash(floor(course).add(lane.mul(count)).add(index * 977 + 5))
      const arrived = smoothstep(seed.mul(0.3), seed.mul(0.3).add(0.08), t)
      // The order to turn runs round the orbit twice.
      const order = fract(round.div(turn).mul(2).sub(t.mul(3.1)).add(seed.mul(0.09)))
      const turned = smoothstep(0, 0.16, order).mul(smoothstep(0.34, 0.16, order))
      const narrow = turned.mul(-0.72).add(1)
      const x = fract(course).sub(0.5).div(narrow)
      const y = fract(across).sub(0.5)
      const size = abs(x).max(abs(y))
      const plate = smoothstep(0.45, 0.41, size)
      const frame = bell(size.sub(0.415), 0.03)
      const wires = bell(fract(x.mul(4)).sub(0.5), 0.1).add(bell(fract(y.mul(3)).sub(0.5), 0.08))
      const glint = bell(order.sub(0.4), 0.055).add(smoothstep(0.985, 1, sin(seed.mul(90).add(t.mul(17)))).mul(0.8))
      const cells = mix(vec3(0.03, 0.15, 1.15), swirl.mul(0.9), seed.mul(seed)).mul(plate.mul(wires.mul(0.6).add(0.42)))
      const gleam = mix(vec3(3, 1.75, 0.6), rim.mul(2.4), seed).mul(plate.mul(glint))
      const inLane = step(0, across).mul(step(across, lanes))
      const front = step(q.y, 0)
      const side = mix(smoothstep(0.43, 0.55, r).mul(0.62), 1, front)
      light = light.add(cells.add(gleam).add(rim.mul(frame.mul(0.5))).mul(inLane.mul(arrived).mul(side)))
      const rail = thread(abs(across.sub(lanes / 2)).sub(lanes / 2 + 0.16), 0.035)
      light = light.add(vec3(2.3, 1.05, 0.28).mul(rail.mul(side).mul(smoothstep(0, 0.2, t)).mul(0.5)))
    }
    return light.mul(smoothstep(1.75, 1.45, r))
  }
}
