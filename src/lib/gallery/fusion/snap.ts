import {clamp} from 'math'

import {ramp} from './ramp.ts'

/** seconds after the snap that the portal has sucked its half of a tether back in */
export const suckedIn = 0.42
/** how wide the stretch of the limp half is that dissolves at a time, as a share of its length */
export const dissolving = 0.6
/** seconds after the snap that its loose end starts to dissolve */
const holding = 0.12
/** the share of its time by which all of it has come apart into dust, which takes the rest to go out */
const apart = 0.76

/** How far the limp half has dissolved `age` seconds after the snap, 0 to 1, if nothing of it is left after `linger` seconds: from its loose end up to what it hangs from. */
export const dissolved = (age: number, linger: number) => clamp((age - holding) / (linger * apart - holding), 0, 1)

/** Seconds after the snap that the piece `share` of the way from the satellite to its loose end comes apart, `firm` being how long it holds out against its neighbors, 0 to 1. */
export const comesApart = (share: number, firm: number, linger: number) => holding + (linger * apart - holding) * (1 - share + firm * dissolving) / (1 + dissolving)

/** How brightly the portal’s half glows `age` seconds after the snap: it blazes as it tears. */
export const halfGlow = (age: number) => (age >= 0 && age < suckedIn ? 1.9 + 1.6 * Math.exp(-age * 18) : 0)

/** How brightly the limp half glows `age` seconds after the snap: it blazes as it tears and grows ever fainter. */
export const tailGlow = (age: number, linger: number) => (age >= 0 && age < linger ? (1.3 + 1.8 * Math.exp(-age * 9)) * (1 - 0.25 * age / linger) * (1 - ramp(linger * 0.9, linger, age)) : 0)
