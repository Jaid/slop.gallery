import type {Finish} from '../feather.ts'

import {smoothstep} from 'math'

import randomOf from '#src/lib/randomOf.ts'

const {abs, PI, sin} = Math
/** the width of a tuft of barbs, in meters */
const tuft = 0.034

/** Combs the vanes of a feather into tufts of barbs, which leave the shaft at a slant. What is still paper stays smooth. */
export default function comb(seed: number, length: number, breadth: number, life: number, fineness: Finish['fineness']): Finish {
  const depth = 0.0013 * smoothstep(0.2, 0.7, life)
  return {
    barbs: (t, u) => {
      const aside = abs(u)
      const way = (t * length - 1.35 * aside * breadth) / tuft + 5 * randomOf(seed, 80) + 0.35 * sin(9 * t + 6 * randomOf(seed, 81))
      return depth * (abs(sin(PI * way)) ** 0.7 - 0.62) * smoothstep(0.08, 0.26, aside) * smoothstep(0.08, 0.28, t)
    },
    fineness,
  }
}
