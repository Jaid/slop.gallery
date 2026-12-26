import type {F, V3} from './patterns.ts'

import {mix, smoothstep, vec3} from 'three/tsl'

import {around, noise, ridge, unit} from './patterns.ts'

/** How an iris is woven, as in a macro shot of one: threads in five sizes that lean, cross and join into a net with dark gaps, brighter in some places than in others. `u` runs from 0 on the pupil’s edge to 1 at the outer one, `loose` tells how far the threads still sway. */
export const woven = (angle: F, u: F, {drift, loose, seed = 0}: {
  drift: F
  loose: F
  seed?: number
}) => {
  const lean = noise(around(angle, 2.7, u.mul(1.3).sub(drift.mul(0.5)).add(seed)))
  const sway = noise(around(angle, 7, u.mul(2.2).sub(drift).add(seed + 5.3)))
  const bent = angle.add(lean.mul(loose.mul(0.2).add(0.16))).add(sway.mul(loose.mul(0.05).add(0.07))).toVar()
  const coarse = ridge(noise(around(bent, 9, u.mul(1.5).add(seed + 1.7))), 16)
  const crossing = ridge(noise(around(bent.sub(lean.mul(0.24)).sub(sway.mul(0.1)), 13, u.mul(2.7).add(seed + 9.1))), 13)
  const middle = ridge(noise(around(bent.add(sway.mul(0.03)), 24, u.mul(2.6).add(seed + 3.3))), 9)
  const joining = ridge(noise(around(bent.sub(sway.mul(0.09)), 29, u.mul(5.2).add(seed + 21))), 9)
  const fine = ridge(noise(around(bent, 58, u.mul(4).add(seed + 7.9))), 4)
  const patches = unit(lean.mul(0.9).add(noise(around(angle, 4.6, u.mul(3).add(seed + 12))).mul(1.3)))
  return {
    lean,
    patches,
    sway,
    threads: coarse.mul(0.8).add(crossing.mul(0.62)).add(middle.mul(0.5)).add(joining.mul(0.34)).add(fine.mul(0.2)).mul(patches.pow(1.6).mul(1.5).add(0.22)),
  }
}
/** The threads’ color: from a deep shade of the fusion’s in the gaps over its own to nearly white where they cross. */
export const lit = (heat: F, rim: V3, swirl: V3): V3 => swirl.pow(vec3(1.5)).mul(0.05).add(swirl.mul(heat.mul(0.66))).add(mix(rim, vec3(1), 0.12).mul(heat.pow(2.6).mul(0.4)))
/** The dark band round an iris and the soft shadow at its pupil, both only once it has settled. */
export const framed = (u: F, settled: F) => smoothstep(1, 0.72, u).mul(mix(0.25, 0.95, settled)).add(mix(0.75, 0.05, settled)).mul(smoothstep(-0.04, 0.22, u).mul(0.92).add(0.08))
/** When an iris settles, as shares of its life: late enough that one hardly knows it for one before its lids fall. */
export const settling = [0.3, 0.72] as const
/** Where the fibers at `u` are as the pupil reacts, right before the lids fall: drawn out from it, as in an eye that has just seen something. */
export const tensed = (u: F, t: F) => u.clamp(0, 2).pow(smoothstep(0.66, 0.84, t).mul(0.32).add(1))
