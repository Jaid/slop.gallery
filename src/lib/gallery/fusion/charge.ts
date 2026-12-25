import type Inhalation from '#src/inhalations/base/Inhalation.ts'
import type {PortalEnvelope} from './envelope.ts'
import type RealityWarp from './RealityWarp.ts'
import type {FusionTiming} from './timing.ts'

import {smoothstep} from 'math'

import feel from './feel.ts'
import {inhalationProgress, warpReach} from './intro.ts'

/** where the charge pinches the ember the hardest, from which on it swells, as a share of the way from the burst to the first introduction */
export const chargePinch = 0.42
/** where the charge snaps open, as a share of the way from the burst to the first introduction: halfway, right on the half beat between them */
export const chargePeak = 0.5

export type Charge = NonNullable<ReturnType<typeof chargeAt>>

/** The ember’s extra energy at the inhalation’s age: the pinch before the snap, its heat after and the flare on it. */
export function chargeShape(age: number) {
  const hit = (at: number, rise: number, tail: number) => smoothstep(at - rise, at, age) * (1 - smoothstep(at, at + tail, age)) ** 2
  return {
    heat: 1.35 * hit(chargePeak, 0.064, 0.25) + 0.22 * hit(0.69, 0.08, 0.18),
    pinch: hit(chargePinch, 0.25, 0.08),
    flare: 1.2 * hit(chargePeak, 0.035, 0.11),
  }
}

/** Vacuum’s charge of the ember `elapsed` seconds into the fusion, as strong as its power, while the portal inhales and the player hasn’t broken the fusion off. */
export function chargeAt(elapsed: number, timing: FusionTiming, canceledAt?: number) {
  const power = feel.chargePower
  if (!power || canceledAt !== undefined && elapsed >= canceledAt) {
    return
  }
  const age = inhalationProgress(elapsed, timing)
  if (age <= 0 || age >= 1) {
    return
  }
  const {heat, pinch, flare} = chargeShape(age)
  return {
    age,
    power,
    heat: heat * power,
    pinch: pinch * power,
    flare: flare * power,
  }
}

/** A short kick of the ember, not a change to the speed that would leave the vortex turned for the rest of the fusion. */
export function chargeEmber(envelope: PortalEnvelope, {heat, pinch, flare}: Charge) {
  envelope.size = envelope.size * (1 - 0.48 * pinch) + 0.21 * heat
  // Keep the vortex legible under the hot rim, even in a room lit in the same hue.
  envelope.energy += 0.88 * heat - 0.3 * pinch
  envelope.light = envelope.light * (1 - 0.54 * pinch) + 8 * heat + 8 * flare
  envelope.flare = 0.105 * heat + 0.085 * flare
  envelope.flash += 0.16 * flare
  envelope.lens = Math.min(1, envelope.lens + 0.2 * heat + 0.32 * pinch)
  envelope.whipped = 1.8 * heat + 0.75 * pinch
}

/** Add to the burst’s wobble in the real warp and the timeline alike. The longer three-ingredient inhalation can outlast the wobble. */
export function chargeWarp(warp: RealityWarp, state: Charge) {
  if (state.age <= 0.17 || state.age >= 0.78) {
    return
  }
  const {age, pinch, power} = state
  const {uniforms} = warp
  if (!warp.visible) {
    for (const value of Object.values(uniforms)) {
      value.value = 0
    }
    uniforms.reach.value = warpReach
    warp.visible = true
  }
  // Narrow the pull before it peaks. A full-room pull folds the offscreen copies of the satellites back into view.
  const local = smoothstep(0.17, 0.355, age) * (1 - smoothstep(0.58, 0.78, age)) * Math.min(1, power * 2)
  uniforms.reach.value += (1.72 - uniforms.reach.value) * local
  const recoil = smoothstep(0.47, 0.555, age) * (1 - smoothstep(0.555, 0.78, age)) ** 2 * power
  uniforms.pull.value += 1.86 * pinch - 0.44 * recoil
  uniforms.twist.value += 0.83 * pinch - 0.14 * recoil
  uniforms.darkness.value += 0.43 * pinch
  uniforms.chroma.value += 0.029 * pinch + 0.013 * recoil
}

/** The intake’s brightness follows the charge, and so does the pace of one that keeps its own, even in a capture with the ember hidden. */
export function updateInhalation(stream: Inhalation, elapsed: number, timing: FusionTiming, radius: number, charge?: Charge, strength = 1) {
  const gain = charge ? 1 + 0.52 * charge.heat + 0.4 * charge.pinch : 1
  stream.update(elapsed, timing, radius, strength * gain, charge?.power)
}
