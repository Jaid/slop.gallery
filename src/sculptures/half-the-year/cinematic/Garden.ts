import {smoothstep} from 'math'

import Garden from '../Garden.ts'

/** Toothed margins and tiny branching veins. Apply the same warp to the underside so the thin folded edges stay intact. */
export default class extends Garden {
  protected override leaf(simple: boolean, t: number, x: number, y: number): [number, number] {
    if (simple) {
      return super.leaf(true, t, x, y)
    }
    const side = Math.abs(x)
    const end = smoothstep(0.18, 0.38, t) * (1 - smoothstep(0.75, 0.97, t))
    const place = (t + 0.035 * x) * 11
    const point = Math.abs(2 * (place - Math.floor(place)) - 1) ** 2
    const cut = 0.093 * end * smoothstep(0.63, 1, side) * (point - 0.54)
    const ribs = Math.cos(2 * Math.PI * (6 * t - 0.8 * side + 0.166 * x))
    const vein = 0.073 * end * smoothstep(0.034, 0.38, side) * (0.5 + 0.5 * ribs) ** 3
    return [x * (1 - cut), y + vein]
  }

  protected override leafSteps(detail: number) {
    return detail === 1 ? 1 : detail * 3
  }
}
