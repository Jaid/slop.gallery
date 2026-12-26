import type {Gaze} from './base/Eye.ts'

import {mix, smoothstep, vec3} from 'three/tsl'

import Eye from './base/Eye.ts'
import {framed, lit, settling, tensed, woven} from './lib/iris.ts'
import {shifted} from './lib/patterns.ts'
import {bell, repeat} from './lib/ringNodes.ts'

/** how many petals each of the two whorls has */
const petals = 7

export default class BlueFlagRing extends Eye {
  protected override readonly beyond = 0.6
  readonly description = 'A flower of light, the one called iris. Two whorls of veined petals unwind from the rim, each with a flame of gold at its foot, and open until they lie side by side without a seam. Then the flower looks back and shuts its eye.'
  readonly id = 'blue-flag'
  readonly title = 'Blue Flag'

  protected paint({across, age, angle, clock, rho, rim, swirl, t}: Gaze) {
    const settled = smoothstep(settling[0], settling[1], t)
    const loose = settled.oneMinus()
    const opened = smoothstep(0, 0.5, t)
    // The petals come out of the rim wound round it, and unwind.
    const wound = angle.add(across.mul(opened.oneMinus().mul(1.1).add(loose.mul(0.16)))).add(clock.mul(0.1))
    const {lean, sway, threads} = woven(wound, tensed(across, t), {
      drift: clock.mul(0.1),
      loose: loose.mul(0.3),
      seed: 57,
    })
    const whorl = (turned: number) => {
      const side = repeat(wound.add(turned), petals).mul(petals / Math.PI).abs()
      // How far out the petal reaches at this side of its middle, wide and round.
      const reach = side.pow(2.4).oneMinus().max(0).sqrt().mul(0.62).add(0.42).add(sway.mul(0.06))
      const u = across.div(mix(reach, 1, settled))
      return {
        edge: bell(u.sub(0.96), 0.05).mul(loose.pow(2)),
        inside: smoothstep(1.02, 0.97, u),
        middle: side.oneMinus(),
        u,
      }
    }
    const [front, back] = [whorl(0), whorl(Math.PI / petals)]
    const petal = (one: ReturnType<typeof whorl>) => {
      const veins = threads.mul(framed(one.u, settled))
      const blush = mix(swirl, shifted(swirl, 0.7), one.u.clamp(0, 1).mul(loose))
      return lit(veins, rim, blush).add(blush.mul(one.u.clamp(0, 1).pow(2).mul(0.2).add(one.middle.max(0).mul(0.05))).mul(loose)).add(mix(rim, vec3(1), 0.3).mul(one.edge.mul(0.7)))
    }
    const flame = mix(smoothstep(0.42, 0.95, front.middle.sub(across.mul(0.5))), 0.45, settled).mul(smoothstep(0.5, 0.06, across.add(lean.mul(0.12))))
    const signal = vec3(1.45, 0.5, 0.06).mul(flame).mul(threads.mul(0.62).add(loose.mul(0.3)))
    const body = smoothstep(0.985, 1.02, rho)
    const inside = front.inside.max(back.inside)
    return {
      cover: inside.mul(mix(0.88, 0.97, smoothstep(0.75, 0.45, across).max(settled))).mul(body).mul(smoothstep(0, 0.06, age)),
      light: mix(petal(back).mul(mix(0.55, 1, settled)).mul(back.inside), petal(front), front.inside).add(signal.mul(inside)).mul(body),
    }
  }
}
