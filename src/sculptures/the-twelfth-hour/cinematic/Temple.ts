import type {Side} from '../shapes.ts'

import {smoothstep} from 'math'

import {circle, curve, samples, v} from '../../lib/sections.ts'
import {bump, sides, tau} from '../shapes.ts'
import Temple, {podium} from '../Temple.ts'
import WaterPedestal from './WaterPedestal.ts'

const {abs, cos, min, PI, sin} = Math

/** the same temple with petals on its capitals, a relief on the outside of either tower and water around the podiums */
export default class extends Temple {
  protected override getPodium(x: number, z: number) {
    return new WaterPedestal(this.mesh, podium, x, z, 3)
  }

  protected override petals(isSimple: boolean, height: number, angle: number) {
    if (isSimple) {
      return 0
    }
    const petal = (0.5 + 0.5 * cos(10 * angle)) ** 1.67
    const cup = smoothstep(0.845, 0.915, height) * smoothstep(1.009, 0.986, height)
    const binding = smoothstep(0.705, 0.731, height) * smoothstep(0.786, 0.765, height)
    return 0.008 * cup * (petal - 0.46) - 0.0031 * binding * (1 + sin(220 * height + angle))
  }

  protected override pylon(side: Side) {
    super.pylon(side)
    this.relief(side)
  }

  /** A ceiling of feathers above a boat passing through a marsh. By daylight she carries the sun, on the return journey only stars. */
  private relief(side: Side) {
    const {carving} = this.mesh
    // Work on the inclined flank of the pylon. The relief never stands more than a few centimeters off the wall.
    const at = (u: number, y: number, h: number) => v(side * (1.081 - 0.082 * (y - 0.251) / 0.673 + h), y, 0.016 + u)
    const disk = (x: number, y: number, r: number) => {
      const facets = curve([[0, 0.027], [0.42, 0.022], [0.71, 0.012], [0.83, 0.007], [0.92, 0.013], [1, 0.009], [1.01, -0.004], [0, -0.006]], 4)
      carving.weave(facets.map(([k, d]) => circle(k ? 56 : 1, a => at(x + r * k * sin(a), y + r * k * cos(a), d * min(1, r * 25)))))
    }
    disk(0, 0.784, 0.097)
    // Long primaries hang down like a curtain. Above them is a second rank of little overlapping coverts.
    for (const s of sides) {
      const feather = (i: number, n: number, short: boolean) => {
        const k = i / n
        const length = short ? 0.134 : 0.281 - 0.077 * k
        const quill = short ? 0.007 : 0
        carving.weave(samples(31, j => {
          const t = j / 30
          const x = 0.077 + 0.207 * k + (0.014 + k * 0.016 + 0.078 * sin(PI * k)) * t
          const y = 0.833 + 0.041 * k - length * t
          const w = min(1, 2.45 * sin(t * PI) ** 0.68) * (0.022 + 0.007 * t) * (1.21 - k * 0.53)
          return circle(!j || j === 30 ? 1 : 16, a => {
            const vane = 0.015 * sin(a) + 0.003 * cos(4 * a) * sin(PI * t) + quill * (0.5 + 0.5 * sin(a))
            return at(s * (x + w * cos(a)), y + w * cos(a) * k * 0.45, vane)
          })
        }))
      }
      for (let i = 1; i <= 8; i++) {
        feather(i, 8, false)
      }
      for (let i = 1; i <= 10; i++) {
        feather(i, 10, true)
      }
      // A thicket of sedges below the oars. The flower heads lean away from the barque.
      for (let i = 0; i < 8; i++) {
        const u = (i + 0.5) / 8
        carving.weave(samples(22, j => {
          const t = j / 21
          const x = 0.238 + 0.161 * u + 0.034 * sin(4 * i) * t * t
          const h = 0.283 + (0.164 + 0.067 * sin(2.42 * i + side)) * t
          const spike = 0.0042 + 0.019 * bump((t - 0.86) / 0.105)
          return circle(j === 0 || j === 21 ? 1 : 12, a => at(s * (x + spike * cos(a)), h, spike * sin(a)))
        }))
      }
    }
    if (side > 0) {
      disk(0, 0.548, 0.076)
    } else {
      for (let i = -1; i < 2; i++) {
        carving.weave(curve([[0, 0.021], [0.49, 0.016], [1, 0.002], [0.93, -0.006], [0, -0.007]], 4).map(([k, d]) => circle(k ? 60 : 1, a => {
          const r = 0.05 * k * (1 - 0.526 * abs(sin(a * 2.5)) ** 0.6)
          return at(0.095 * i + r * sin(a), 0.585 - 0.047 * abs(i) + r * cos(a), d)
        })))
      }
    }
    const boat = curve([[-0.231, 0.561, 0], [-0.224, 0.523, 0.017], [-0.19, 0.472, 0.024], [-0.099, 0.443, 0.036], [0.109, 0.437, 0.035], [0.185, 0.468, 0.02], [0.245, 0.526, 0]], 8)
    carving.weave(boat.map(([x, y, w]) => circle(w ? 32 : 1, a => at(side * x, y + w * sin(a), 0.771 * w * cos(a) * (1 - 0.219 * sin(6 * a))))))
    for (const row of [0, 1]) {
      carving.weave(samples(121, i => {
        const t = i / 120
        return circle(i && t < 1 ? 12 : 1, a => {
          const ripple = 0.014 * sin(6 * tau * t) + 0.004 * cos(3 * tau * t)
          return at(0.452 * (t - 0.5), 0.326 + 0.044 * row + ripple + 0.01 * cos(a), 0.011 * sin(a))
        })
      }))
    }
  }
}
