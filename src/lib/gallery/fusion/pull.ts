import {clamp} from 'math'

import feel from './feel.ts'
import {ramp} from './ramp.ts'

/**
 * How a fusion’s tethers set the satellites going, from the ignition until the whirl is at full speed. A rope only pulls along itself: it has to bow ahead before it can turn anything, and hangs straight while it doesn’t.
 * They do it in two long pulls. The tethers bow for as long as they set the satellites going, hang straight for a moment as those keep pace, and bow again as the portal pulls them up to full speed. The satellites speed up exactly while the tethers are bowed.
 * Every moment here is in seconds of the choreography since the ignition.
 */

/** when the whirl is at full speed */
export const gathering = 1.2
/** how far the whirl turns while it gathers speed, in seconds at full speed: as far however long the first bow lasts, so the release comes at the same angle and everything after it stays the same */
export const turnedInAll = gathering / 3
/** when the satellites give way to the bowing tethers */
export const givingWay = 0.1
/** when the tethers have caught on */
const caught = 0.048
/** how long the tethers hang straight between their two bows, while the satellites neither speed up nor slow down */
const breath = 0.1
/** how fast the first bow builds up and how gently it straightens */
const [building, easing] = [1.3, 1.5]
const summit = building / (building + easing)
const height = summit ** building * (1 - summit) ** easing
/** how hard the first bow strains to set the satellites going, 0 to 1 */
export function strainAt(at: number) {
  const share = clamp((at - caught) / (feel.straightAfter - caught), 0, 1)
  return share ** building * (1 - share) ** easing / height
}
/** how far the tethers bow ahead, as a share of their length */
export function bowAt(at: number) {
  return feel.firstBow * strainAt(at) + feel.lastBow * ramp(feel.straightAfter, gathering, at)
}

/** how far the tethers have drawn the satellites in, 0 to 1 */
export function tautAt(at: number) {
  return 0.6 * ramp(caught, feel.straightAfter, at) + 0.4 * ramp(feel.straightAfter, gathering, at)
}

/** how fast the whirl turns, as a share of its full speed */
export function speedAt(at: number) {
  const first = firstPull()
  return first * ramp(givingWay, feel.straightAfter, at) + (1 - first) * ramp(feel.straightAfter + breath, gathering, at)
}

/** how far the whirl has turned, in seconds at full speed */
export function turnedAt(at: number) {
  const first = firstPull()
  return first * covered(givingWay, feel.straightAfter, at) + (1 - first) * covered(feel.straightAfter + breath, gathering, at)
}

/** how far something has come that sped up along a {@link ramp} from `from` to `to` and keeps its speed since, in seconds at that speed */
function covered(from: number, to: number, at: number) {
  const share = clamp((at - from) / (to - from), 0, 1)
  return (to - from) * (share ** 3 - share ** 4 / 2) + Math.max(0, at - to)
}
/** the share of the full speed the first pull gets the satellites to, so both together turn them {@link turnedInAll} */
function firstPull() {
  const {straightAfter} = feel
  const [early, late] = [gathering - (givingWay + straightAfter) / 2, (gathering - straightAfter - breath) / 2]
  return (turnedInAll - late) / (early - late)
}
