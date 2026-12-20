import type Inhalation from '#src/inhalations/base/Inhalation.ts'
import type {InhalationId} from '#src/inhalations/choice.ts'
import type {PortalEnvelope} from './envelope.ts'
import type RealityWarp from './RealityWarp.ts'
import type {FusionTiming} from './timing.ts'

import feel from './feel.ts'
import {implosion, inhalationProgress, introSeconds, warpReach} from './intro.ts'
import {ramp} from './ramp.ts'

/** where the charge snaps open, as a share of the way from the burst to the first introduction: halfway, right on the half beat between them */
export const chargePeak = 0.5

/** The ember’s extra energy at the inhalation’s age: the pinch before the snap, its heat after and the flare on it. */
export function chargeShape(age: number) {
  const hit = (at: number, rise: number, tail: number) => ramp(at - rise, at, age) * (1 - ramp(at, at + tail, age)) ** 2
  return {
    heat: 1.35 * hit(chargePeak, 0.064, 0.25) + 0.22 * hit(0.69, 0.08, 0.18),
    pinch: hit(0.42, 0.25, 0.08),
    flare: 1.2 * hit(chargePeak, 0.035, 0.11),
  }
}

/** Shares of travel spent establishing the source, rushing into the squeeze and feeding the smaller rebound. The rest always advances. */
const vacuumTravel: Record<InhalationId, readonly [lift: number, pull: number, recoil: number]> = {
  // Lift the jets to the rim before it closes, then swallow most of the spray on the snap.
  wellspring: [0.255, 0.37, 0.075],
  // The three scales fold at about 65%, 82% and 99% of their own time. Let the first two land on the two accents.
  astrolabe: [0.205, 0.284, 0.1],
  // Hang the clusters, then pull the densest part of the shower through the pinch.
  starfall: [0.17, 0.39, 0.105],
  // The channels already dart. Leave enough time between bolts to read them after the flash.
  stormcall: [0.065, 0.314, 0.14],
  // The streaks lose their long tails early. Keep the second wave outside until the room springs back.
  slipstream: [0.055, 0.243, 0.145],
  // Astrolabe’s: the hypercubes unfold early and spin up through the snap until they fold in.
  tesseract: [0.205, 0.284, 0.1],
  // Starfall’s: the wings unfurl, beat as the ember pinches shut and fold over the snap.
  seraph: [0.17, 0.39, 0.105],
  // Stormcall’s: the beams collide on the snap, leaving the recoil for the curling tracks.
  collider: [0.065, 0.314, 0.14],
  // Tesseract’s: the glass splits on the squeeze and the fragments tumble back into the ember.
  rupture: [0.205, 0.284, 0.1],
}
export type Charge = NonNullable<ReturnType<typeof chargeAt>>

/** Redistribute the particle clock rather than starting another effect. Keep a positive base speed and leave Slipstream’s delayed start intact. */
export function intakeAge(age: number, power: number, breath: InhalationId) {
  if (!power || age <= 0.04 || age >= 1) {
    return age
  }
  const [lift, pull, recoil] = vacuumTravel[breath]
  const cruise = 1 - lift - pull - recoil
  const drawn = 0.04 + cruise * (age - 0.04) + 0.96 * (lift * ramp(0.04, 0.355, age) + pull * ramp(0.355, 0.525, age) + recoil * ramp(0.55, 0.755, age))
  return age + (drawn - age) * Math.min(power, 1)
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
  const local = ramp(0.17, 0.355, age) * (1 - ramp(0.58, 0.78, age)) * Math.min(1, power * 2)
  uniforms.reach.value += (1.72 - uniforms.reach.value) * local
  const recoil = ramp(0.47, 0.555, age) * (1 - ramp(0.555, 0.78, age)) ** 2 * power
  uniforms.pull.value += 1.86 * pinch - 0.44 * recoil
  uniforms.twist.value += 0.83 * pinch - 0.14 * recoil
  uniforms.darkness.value += 0.43 * pinch
  uniforms.chroma.value += 0.029 * pinch + 0.013 * recoil
}

/** Give the drawn stream its own lead into the same accent. */
export function intakeTime({age, power}: Charge, timing: FusionTiming, design: InhalationId) {
  const start = introSeconds(implosion, timing)
  const duration = introSeconds(timing.rhythm.beats[0], timing) - start
  return start + duration * intakeAge(age, power, design)
}

/** The intake’s own pace and brightness follow the charge, even in a capture with the ember hidden. */
export function updateInhalation(stream: Inhalation, elapsed: number, timing: FusionTiming, radius: number, charge?: Charge, strength = 1) {
  const intake = charge ? intakeTime(charge, timing, stream.design) : elapsed
  const gain = charge ? 1 + 0.52 * charge.heat + 0.4 * charge.pinch : 1
  stream.update(intake, timing, radius, strength * gain)
}
